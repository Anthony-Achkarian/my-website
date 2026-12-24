import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { saveStripeCustomer, type Account } from "../../../lib/accounts";
import { INQUIRY_ONLY, priceLine, sanitizeCart, type PricedLine } from "../../../lib/cart";
import { currentAccount } from "../../../lib/session";

const SHIPPING_COUNTRIES: Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[] = [
  "US", "CA", "GB", "AU", "DE", "FR", "NL", "SE", "NO", "DK",
];

/** Apple's "Hide My Email" addresses reject mail from Stripe and Printful, so Checkout asks for another one. */
const canGetOrderEmails = (email: string | null) => email !== null && !email.endsWith("@privaterelay.appleid.com");

/**
 * The account's customer in Stripe, made at the first checkout. It ties the
 * order to the account and lets Stripe fill in the shipping address next time.
 */
async function stripeCustomer(stripe: Stripe, account: Account): Promise<string> {
  if (account.stripeCustomerId) return account.stripeCustomerId;
  const customer = await stripe.customers.create({
    ...(canGetOrderEmails(account.email) ? { email: account.email! } : {}),
    ...(account.name ? { name: account.name } : {}),
    metadata: { accountId: account.id },
  });
  await saveStripeCustomer(account.id, customer.id);
  return customer.id;
}

/**
 * Creates a Stripe Checkout session for everything in the cart.
 *
 * Names, prices, images and Printful ids all come from lib/products.ts (via
 * lib/cart.ts), the same list the merch page renders, so what a buyer sees and
 * what they are charged for can't drift apart. Each line carries its Printful
 * id in the Stripe product's metadata, where the order webhook reads it.
 */
export async function POST(request: NextRequest) {
  let body: { items?: unknown; productId?: string; size?: string; color?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // A page opened before the cart existed still sends one item.
  const raw: unknown[] = Array.isArray(body.items)
    ? body.items
    : body.productId
      ? [{ productId: body.productId, size: body.size ?? "", color: body.color ?? "", quantity: 1 }]
      : [];

  const asksForInquiryOnly = raw.some(
    (item) =>
      typeof item === "object" &&
      item !== null &&
      INQUIRY_ONLY.has(String((item as { productId?: unknown }).productId))
  );
  if (asksForInquiryOnly) {
    return NextResponse.json(
      {
        error: "This product is not available for direct purchase. Please contact us for inquiries.",
        inquiryOnly: true,
      },
      { status: 403 }
    );
  }

  const lines = sanitizeCart(raw)
    .map(priceLine)
    .filter((line): line is PricedLine => line !== null);
  if (lines.length === 0) {
    return NextResponse.json(
      { error: "Your cart is empty, or its items are no longer available." },
      { status: 400 }
    );
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://arkindustriestech.com";

  const order: Stripe.Checkout.SessionCreateParams = {
    mode: "payment",
    line_items: lines.map((line) => ({
      price_data: {
        currency: "usd",
        unit_amount: line.unitPrice,
        product_data: {
          name: line.product.name + (line.label ? ` — ${line.label}` : ""),
          description: line.product.description,
          images: [line.product.image],
          // Exactly one Printful id is set; the webhook turns it into the Printful line item.
          metadata: {
            productId: line.productId,
            size: line.size,
            color: line.color,
            printfulVariantId: line.printfulVariantId ? String(line.printfulVariantId) : "",
            printfulExternalVariantId: line.printfulExternalVariantId ?? "",
          },
        },
      },
      quantity: line.quantity,
    })),
    shipping_address_collection: { allowed_countries: SHIPPING_COUNTRIES },
    phone_number_collection: { enabled: true },
    metadata: {
      isPrintful: "true",
      lines: String(lines.length),
    },
    success_url: `${origin}/merch/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/cart`,
  };

  // Trouble with an account never stops a sale: the buyer checks out as a guest instead.
  const account = await currentAccount().catch((err) => {
    console.error("Couldn't read the account at checkout:", err);
    return null;
  });
  let session: Stripe.Checkout.Session | null = null;
  if (account) {
    try {
      const customer = await stripeCustomer(stripe, account);
      session = await stripe.checkout.sessions.create({ ...order, customer, customer_update: { shipping: "auto" } });
    } catch (err) {
      console.error("Couldn't check out with the account's Stripe customer:", err);
      const gone = err instanceof Stripe.errors.StripeInvalidRequestError && err.code === "resource_missing";
      if (gone) await saveStripeCustomer(account.id, null).catch(() => {});
    }
  }
  session ??= await stripe.checkout.sessions.create({
    ...order,
    ...(account && canGetOrderEmails(account.email) ? { customer_email: account.email! } : {}),
  });

  return NextResponse.json({ url: session.url });
}
