import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { auth, authEnabled } from "../../../auth";
import { INQUIRY_ONLY, priceLine, sanitizeCart, type PricedLine } from "../../../lib/cart";

const SHIPPING_COUNTRIES: Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[] = [
  "US", "CA", "GB", "AU", "DE", "FR", "NL", "SE", "NO", "DK",
];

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

  // Signed-in buyers check out under their Google email, so the order shows
  // up on their My Orders page.
  let customerEmail: string | undefined;
  if (authEnabled) {
    const session = await auth();
    customerEmail = session?.user?.email ?? undefined;
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://arkindustriestech.com";

  const session = await stripe.checkout.sessions.create({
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
    ...(customerEmail ? { customer_email: customerEmail } : {}),
    shipping_address_collection: { allowed_countries: SHIPPING_COUNTRIES },
    phone_number_collection: { enabled: true },
    metadata: {
      isPrintful: "true",
      lines: String(lines.length),
    },
    success_url: `${origin}/merch/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/cart`,
  });

  return NextResponse.json({ url: session.url });
}
