import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "./components/SiteNav";
import SiteFooter from "./components/SiteFooter";

export const metadata: Metadata = { title: "Page not found" };

/** Shown for any address that doesn't exist, in the site's own style. */
export default function NotFound() {
  return (
    <>
      <SiteNav />
      <main className="signin-page">
        <div className="signin-card">
          <div className="section-label">404</div>
          <h1>Page not found</h1>
          <p>This page doesn&apos;t exist or has moved.</p>
          <Link href="/" className="btn-primary">
            Back to home →
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
