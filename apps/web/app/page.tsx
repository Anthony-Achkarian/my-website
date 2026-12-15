import { Syncopate } from "next/font/google";
import SiteNav from "./components/SiteNav";

/** Wide, aerospace-style capitals for the name. */
const wordmarkFont = Syncopate({
  subsets: ["latin"],
  weight: "700",
  display: "swap",
  variable: "--font-wordmark",
});

/**
 * Single-screen landing: just the name on the graph-paper background.
 * Products and company pages are reached from the nav menus.
 */
export default function Home() {
  return (
    <>
      <SiteNav />

      <main className="hero home-hero">
        <div className="hero-content home-content">
          <h1 className={`home-wordmark ${wordmarkFont.variable}`}>Ark Industries</h1>
        </div>
      </main>
    </>
  );
}
