import ParticleField from "./components/ParticleField";
import SiteNav from "./components/SiteNav";

/**
 * Single-screen landing: the name and the mission, nothing to scroll.
 * Products are reached from the nav's Products menu.
 */
export default function Home() {
  return (
    <>
      <SiteNav />

      <main className="hero home-hero">
        <ParticleField />

        <div className="hero-content home-content">
          <h1>
            Ark <span className="gradient-text">Industries</span>
          </h1>
          <p className="home-label">Our Mission</p>
          <p className="home-mission">To build compute and robotics.</p>
        </div>
      </main>
    </>
  );
}
