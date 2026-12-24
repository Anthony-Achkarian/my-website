import Stripe from "stripe";
import type { Account } from "./accounts";
import { printfulExternalId, printfulHeaders } from "./printful";

export type OrderStatus = "processing" | "in-production" | "on-hold" | "partly-shipped" | "shipped" | "canceled";

export type Order = {
  id: string;
  /** Unix seconds. */
  created: number;
  /** In cents. */
  total: number;
  items: { name: string; quantity: number }[];
  status: OrderStatus;
  trackingUrl: string | null;
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  processing: "Processing",
  "in-production": "Being made",
  "on-hold": "On hold",
  "partly-shipped": "Partly shipped",
  shipped: "Shipped",
  canceled: "Canceled",
};
export const statusLabel = (status: OrderStatus) => STATUS_LABEL[status];

/** Printful's order status, in the customer's words. Unknown or missing means it's still being processed. */
async function fulfilment(externalId: string): Promise<{ status: OrderStatus; trackingUrl: string | null }> {
  try {
    const res = await fetch(`https://api.printful.com/orders/@${externalId}`, {
      headers: printfulHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return { status: "processing", trackingUrl: null };
    const result = (await res.json()).result as
      | { status?: string; shipments?: { tracking_url?: string }[] }
      | undefined;
    const status: OrderStatus =
      result?.status === "fulfilled"
        ? "shipped"
        : result?.status === "partial"
          ? "partly-shipped"
          : result?.status === "inprocess"
            ? "in-production"
            : result?.status === "onhold"
              ? "on-hold"
              : result?.status === "canceled"
                ? "canceled"
                : "processing";
    const trackingUrl = result?.shipments?.find((s) => s.tracking_url)?.tracking_url ?? null;
    return { status, trackingUrl };
  } catch {
    return { status: "processing", trackingUrl: null };
  }
}

/**
 * Paid merch orders for an account, newest first: what was bought from Stripe,
 * and where it is from Printful. Orders placed while signed in are found by the
 * account's Stripe customer; ones placed as a guest, by the confirmed email.
 */
export async function ordersFor(account: Pick<Account, "email" | "stripeCustomerId">): Promise<Order[]> {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const lists = await Promise.all([
    account.stripeCustomerId
      ? stripe.checkout.sessions.list({ customer: account.stripeCustomerId, limit: 25 }).catch((err) => {
          // The customer was deleted in Stripe; the email still finds the orders.
          if (err instanceof Stripe.errors.StripeInvalidRequestError && err.code === "resource_missing") return null;
          throw err;
        })
      : null,
    account.email ? stripe.checkout.sessions.list({ customer_details: { email: account.email }, limit: 25 }) : null,
  ]);
  const sessions = new Map(lists.flatMap((list) => list?.data ?? []).map((session) => [session.id, session]));
  const paid = [...sessions.values()]
    .filter((s) => s.status === "complete" && s.payment_status === "paid")
    .sort((a, b) => b.created - a.created);

  return Promise.all(
    paid.map(async (session) => {
      const [lineItems, progress] = await Promise.all([
        stripe.checkout.sessions.listLineItems(session.id, { limit: 100 }),
        fulfilment(printfulExternalId(session)),
      ]);
      return {
        id: typeof session.payment_intent === "string" ? session.payment_intent : session.id,
        created: session.created,
        total: session.amount_total ?? 0,
        items: lineItems.data.map((line) => ({ name: line.description ?? "Item", quantity: line.quantity ?? 1 })),
        ...progress,
      };
    })
  );
}
