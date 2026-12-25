import Image from "next/image";
import SiteNav from "./components/SiteNav";

/**
 * Single-screen landing: just the logo.
 * Products and company pages are reached from the nav menus.
 */
export default function Home() {
  return (
    <>
      <SiteNav />

      <main className="hero home-hero">
        <div className="hero-content home-content">
          <h1 className="home-logo">
            <Image src="/axiom/logo.svg" alt="Axiom" width={687} height={661} priority />
          </h1>
        </div>
      </main>
    </>
  );
}
