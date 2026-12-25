"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { products, Product, getVariant } from "../../lib/products";
import { INQUIRY_ONLY } from "../../lib/cart";
import SiteNav from "../components/SiteNav";
import SiteFooter from "../components/SiteFooter";
import { useStore } from "../components/StoreProvider";

// ── Merch card (Apparel / Accessories) ──────────────────────────────────────
function ProductCard({ product }: { product: Product }) {
  const [size, setSize] = useState(product.sizes?.[1] ?? product.variants?.[0]?.size ?? "");
  const color = product.variants?.[0]?.color ?? "";
  const { add, items } = useStore();
  const [justAdded, setJustAdded] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const variant = product.variants ? getVariant(product, size, color) : null;
  const price = variant?.price ?? product.price ?? 0;
  const inCart = items.some((item) => item.productId === product.id);

  const handleAdd = () => {
    add({ productId: product.id, size, color });
    setJustAdded(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setJustAdded(false), 1600);
  };

  return (
    <div className="merch-card">
      <div className="merch-card-image">
        <img src={product.image} alt={product.name} onError={(e) => {
          (e.target as HTMLImageElement).src = "/axiom/logo.svg";
        }} />
        <span className="merch-category">{product.category}</span>
      </div>
      <div className="merch-card-body">
        <h3>{product.name}</h3>
        <p>{product.description}</p>

        {product.sizes && (
          <div className="merch-sizes">
            {product.sizes.map((s) => (
              <button
                key={s}
                className={`merch-size-btn${size === s ? " active" : ""}`}
                onClick={() => setSize(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="merch-card-footer">
          <span className="merch-price">${(price / 100).toFixed(2)}</span>
          <button className="btn-primary merch-buy-btn" onClick={handleAdd}>
            {justAdded ? "Added ✓" : "Add to Cart"}
          </button>
        </div>
        {inCart && (
          <Link href="/cart" className="merch-view-cart">
            In your cart · View cart →
          </Link>
        )}
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function MerchPage() {
  const merchProducts = products.filter((p) => p.category !== "Robotics" && !INQUIRY_ONLY.has(p.id));

  return (
    <main className="merch-page">
      {/* NAV */}
      <SiteNav />

      <div className="merch-hero">
        <div className="hero-badge">ARK Store</div>
        <h1>ARK <span className="gradient-text">Products</span></h1>
        <p>Hardware, apparel, and gear engineered for the future.</p>
      </div>

      {/* ── Merch Section ── */}
      <section className="merch-grid-section">
        <div className="container">
          <div className="section-label">
            <span className="section-label-dot" />
            Apparel &amp; Accessories
          </div>
          <div className="merch-grid">
            {merchProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
