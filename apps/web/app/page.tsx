import SiteNav from "./components/SiteNav";

/**
 * Single-screen landing: the header on an empty classic-blue page.
 * Products and company pages are reached from the nav menus.
 */
export default function Home() {
  return (
    <>
      <SiteNav />

      <main className="home-hero">
        {/* For search engines and screen readers; nothing shows on the page */}
        <h1 className="sr-only">Ark Industries</h1>
      </main>
    </>
  );
}
