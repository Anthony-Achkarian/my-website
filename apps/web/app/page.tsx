import { Syncopate } from "next/font/google";
import ParticleField from "./components/ParticleField";
import SiteNav from "./components/SiteNav";

/** Wide, aerospace-style capitals for the name. */
const wordmarkFont = Syncopate({
  subsets: ["latin"],
  weight: "700",
  display: "swap",
  variable: "--font-wordmark",
});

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
          <h1 className={`home-wordmark ${wordmarkFont.variable}`}>Ark Industries</h1>
          <p className="home-tagline">Compute and Robotics</p>
        </div>
      </main>
    </>
  );
}
