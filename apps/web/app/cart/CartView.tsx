"use client";

import Link from "next/link";
import { useState } from "react";
import { useStore } from "../components/StoreProvider";
import { MAX_QUANTITY, formatPrice, lineKey, priceLine, type PricedLine } from "../../lib/cart";

export default function CartView() {
  const { ready, items, setQuantity, remove, authEnabled, user, signIn } = useStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const lines = items.map(priceLine).filter((line): line is PricedLine => line !== null);
  const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);

  const checkout = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.error ?? "Checkout didn't open. Please try again.");
    } catch {
      setError("Checkout didn't open. Please try again.");
    }
    setLoading(false);
  };

  if (!ready) {
    return (
      <section className="cart-page">
        <div className="container cart-inner">
          <h1>Your cart</h1>
        </div>
      </section>
    );
  }

  if (lines.length === 0) {
    return (
      <section className="cart-page">
        <div className="container cart-inner cart-empty">
          <h1>Your cart is empty</h1>
          <p>Add something from the merch store and it will show up here.</p>
          <Link href="/merch" className="btn-primary">
            Shop merch →
          </Link>
          {authEnabled && !user && (
            <p className="cart-signin">
              Saved a cart on another device?{" "}
              <button type="button" onClick={() => signIn("/cart")}>
                Sign in
              </button>
            </p>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="cart-page">
      <div className="container cart-inner">
        <h1>Your cart</h1>

        <ul className="cart-lines">
          {lines.map((line) => {
            const key = lineKey(line);
            return (
              <li key={key} className="cart-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="cart-line-image" src={line.product.image} alt="" />
                <div className="cart-line-info">
                  <h2>{line.product.name}</h2>
                  {line.label && <p>{line.label}</p>}
                  <p>{formatPrice(line.unitPrice)} each</p>
                </div>
                <div className="cart-qty" role="group" aria-label={`Quantity of ${line.product.name}`}>
                  <button
                    type="button"
                    onClick={() => setQuantity(key, line.quantity - 1)}
                    disabled={line.quantity <= 1}
                    aria-label="One fewer"
                  >
                    −
                  </button>
                  <span aria-live="polite">{line.quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(key, line.quantity + 1)}
                    disabled={line.quantity >= MAX_QUANTITY}
                    aria-label="One more"
                  >
                    +
                  </button>
                </div>
                <div className="cart-line-total">{formatPrice(line.unitPrice * line.quantity)}</div>
                <button type="button" className="cart-remove" onClick={() => remove(key)}>
                  Remove
                </button>
              </li>
            );
          })}
        </ul>

        <div className="cart-summary">
          <div className="cart-subtotal">
            <span>Subtotal</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>
          <p className="cart-note">You&apos;ll see the final total at checkout.</p>
          {error && (
            <p className="cart-error" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="btn-primary cart-checkout" onClick={checkout} disabled={loading}>
            {loading ? "Opening checkout…" : "Checkout →"}
          </button>
          {authEnabled && !user && (
            <p className="cart-signin">
              Want this cart on every device?{" "}
              <button type="button" onClick={() => signIn("/cart")}>
                Sign in
              </button>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
