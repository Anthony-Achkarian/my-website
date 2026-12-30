import type { Metadata } from "next";
import SiteNav from "../components/SiteNav";
import SiteFooter from "../components/SiteFooter";
import NotifyForm from "./NotifyForm";
import "./atto.css";

const DESCRIPTION = "Atto is the AI we're building at Ark Industries. The first version is on the way.";

export const metadata: Metadata = {
  title: "Atto",
  description: DESCRIPTION,
  alternates: { canonical: "/atto" },
  openGraph: {
    type: "website",
    siteName: "Ark Industries",
    title: "Atto — Ark Industries",
    description: DESCRIPTION,
    url: "/atto",
  },
  twitter: {
    card: "summary_large_image",
    title: "Atto — Ark Industries",
    description: DESCRIPTION,
  },
};

/**
 * Atto, our AI, in the same look as the rest of the site. The medical billing
 * landing page that was at this address is kept in git at fdd454f.
 */
export default function AttoPage() {
  return (
    <>
      <SiteNav />

      <main>
        <header className="hero">
          <div className="hero-content">
            <div className="section-label">Atto · AI · In development</div>
            <h1>Meet Atto.</h1>
            <p>Atto is the AI we&rsquo;re building at Ark Industries. The first version is on the way.</p>
            <NotifyForm />
          </div>
        </header>
      </main>

      <SiteFooter />
    </>
  );
}
