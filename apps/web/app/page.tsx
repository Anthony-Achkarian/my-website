import ParticleField from "./components/ParticleField";
import SiteNav from "./components/SiteNav";

/**
 * Single-screen landing: the name and tagline, nothing to scroll.
 * Products are reached from the nav's Products menu.
 */
export default function Home() {
  return (
    <>
      <SiteNav />

      <main className="hero home-hero">
        <ParticleField />

        <div className="hero-content home-content">
          <h1>Ark Industries</h1>
          <p className="home-tagline">Compute and Robotics</p>
        </div>
      </main>
    </>
  );
}
