import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getShippingDetails } from "../../../lib/checkout-shipping";
import {
  printfulExternalId,
  printfulHeaders,
  printfulOrderItem,
  printfulRefFromMetadata,
} from "../../../lib/printful";

/**
 * The Printful line items for a paid session. Cart checkouts keep each line's
 * Printful id on its Stripe product (see app/api/checkout); one-item sessions
 * from before the cart kept it on the session itself.
 */
async function printfulItems(stripe: Stripe, session: Stripe.Checkout.Session) {
  const legacyRef = printfulRefFromMetadata(session.metadata);
  if (legacyRef) return [printfulOrderItem(legacyRef, 1)];

  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, {
    limit: 100,
    expand: ["data.price.product"],
  });
  return lineItems.data.map((line) => {
    const product = line.price?.product;
    const ref = product && typeof product === "object" && !("deleted" in product && product.deleted)
      ? printfulRefFromMetadata((product as Stripe.Product).metadata)
      : null;
    if (!ref) throw new Error(`Checkout ${session.id} line "${line.description}" has no Printful variant id`);
    return printfulOrderItem(ref, line.quantity ?? 1);
  });
}

async function createPrintfulOrder(stripe: Stripe, session: Stripe.Checkout.Session) {
  // Direct (non-Printful) products are fulfilled by hand.
  const isPrintful = session.metadata?.isPrintful !== "false";
  if (!isPrintful) return;

  const shipping = getShippingDetails(session);

  // A paid Printful order without an address or variant is a failure, not a
  // skip. Throwing makes the webhook return 500, so Stripe retries and flags
  // the failed delivery in the dashboard instead of the order vanishing.
  if (!shipping?.address) {
    throw new Error(`Checkout ${session.id} has no shipping address`);
  }
  const items = await printfulItems(stripe, session);
  if (items.length === 0) {
    throw new Error(`Checkout ${session.id} has no items`);
  }

  const body = {
    // Unique per store, so a retried webhook can never create a second order.
    external_id: printfulExternalId(session),
    recipient: {
      name: shipping.name,
      address1: shipping.address.line1,
      address2: shipping.address.line2 || "",
      city: shipping.address.city,
      state_code: shipping.address.state,
      country_code: shipping.address.country,
      zip: shipping.address.postal_code,
      email: session.customer_details?.email || "",
      phone: session.customer_details?.phone || "",
    },
    items,
    retail_costs: {
      subtotal: ((session.amount_total ?? 0) / 100).toFixed(2),
      currency: "USD",
    },
  };

  // confirm=true tells Printful to submit the order to fulfillment immediately
  // (instead of leaving it as a draft). This is required for live mode.
  const res = await fetch("https://api.printful.com/orders?confirm=true", {
    method: "POST",
    headers: printfulHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    // Stripe retries a webhook when it didn't get our answer, even if the
    // order went through, and Printful rejects the repeated external_id.
    // Look the order up: one already submitted for fulfillment means done.
    const existing = await fetch(`https://api.printful.com/orders/@${body.external_id}`, {
      headers: printfulHeaders(),
    });
    if (existing.ok) {
      const status: string = (await existing.json()).result?.status ?? "";
      if (status && status !== "draft" && status !== "failed") {
        console.log(`Printful order ${body.external_id} already exists (${status})`);
        return;
      }
      console.error(`Printful order ${body.external_id} exists but is ${status || "unknown"}:`, err);
    } else {
      console.error("Printful order failed:", err);
    }
    throw new Error("Printful order creation failed");
  }

  const data = await res.json();
  console.log("Printful order created:", data.result?.id);
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const sig = request.headers.get("stripe-signature");

  if (!sig) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  let stripeEvent: Stripe.Event;

  try {
    stripeEvent = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (stripeEvent.type === "checkout.session.completed") {
    const session = stripeEvent.data.object as Stripe.Checkout.Session;
    try {
      await createPrintfulOrder(stripe, session);
    } catch (err) {
      console.error("Failed to create Printful order:", err);
      return NextResponse.json({ error: "Order creation failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
