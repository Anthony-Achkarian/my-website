import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatPrice } from "../../../lib/cart";
import { ordersFor, statusLabel, type Order } from "../../../lib/orders";
import { currentAccount } from "../../../lib/session";
import { authEnabled } from "../../../lib/signin-config";
import SiteNav from "../../components/SiteNav";
import SiteFooter from "../../components/SiteFooter";

export const metadata: Metadata = {
  title: "My Orders",
  robots: { index: false },
};

export const dynamic = "force-dynamic";

const formatDate = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

export default async function OrdersPage() {
  if (!authEnabled) notFound();
  const account = await currentAccount();
  if (!account) redirect("/signin?next=/account/orders");

  let orders: Order[] = [];
  let failed = false;
  try {
    orders = await ordersFor(account);
  } catch (err) {
    console.error("Couldn't load orders:", err);
    failed = true;
  }

  return (
    <>
      <SiteNav />
      <main className="orders-page">
        <div className="container orders-inner">
          <h1>My Orders</h1>
          <p className="orders-sub">
            {account.email
              ? `Merch orders from this account or placed with ${account.email}.`
              : "Merch orders placed from this account."}
          </p>

          {failed ? (
            <p className="orders-empty">Your orders couldn&apos;t be loaded right now. Please try again in a minute.</p>
          ) : orders.length === 0 ? (
            <div className="orders-empty">
              <p>No orders yet. Orders you check out while signed in will show up here.</p>
              <Link href="/merch" className="btn-primary">
                Shop merch →
              </Link>
            </div>
          ) : (
            <ul className="orders-list">
              {orders.map((order) => (
                <li key={order.id} className="order-card">
                  <div className="order-head">
                    <span className="order-date">{formatDate(order.created)}</span>
                    <span className={`order-status order-status--${order.status}`}>{statusLabel(order.status)}</span>
                  </div>
                  <ul className="order-items">
                    {order.items.map((item, i) => (
                      <li key={i}>
                        {item.quantity > 1 ? `${item.quantity} × ` : ""}
                        {item.name}
                      </li>
                    ))}
                  </ul>
                  <div className="order-foot">
                    <span>Total {formatPrice(order.total)}</span>
                    {order.trackingUrl && (
                      <a href={order.trackingUrl} target="_blank" rel="noreferrer">
                        Track package →
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
