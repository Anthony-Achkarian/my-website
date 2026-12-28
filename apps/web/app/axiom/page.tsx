import type { Metadata, Viewport } from "next";
import { Michroma } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import NotifyForm from "./NotifyForm";
import "./axiom.css";

/** Wide and squared off, like the letters in the logo. */
const michroma = Michroma({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-axiom" });

const description =
  "Axiom 1 is AI medical billing software. It's part of Ark Industries, and the first version is on the way.";

export const metadata: Metadata = {
  title: { absolute: "Axiom 1" },
  description,
  alternates: { canonical: "/axiom" },
  openGraph: { type: "website", siteName: "Axiom 1", title: "Axiom 1", description, url: "/axiom" },
  twitter: { card: "summary_large_image", title: "Axiom 1", description },
};

export const viewport: Viewport = { themeColor: "#5c6f92", colorScheme: "dark" };

/**
 * Landing page for Axiom 1, our medical billing software. It has its own look
 * and none of the Ark header, so it can move to its own domain as it is.
 */
export default function AxiomPage() {
  return (
    <div className={`axiom ${michroma.variable}`}>
      <header>
        <Image className="axiom-logo" src="/axiom/logo-small.svg" alt="Axiom" width={687} height={661} priority />
      </header>

      <main>
        <h1 className="axiom-statements">
          <span>Axiom&nbsp;1 is AI medical billing software. </span>
          <span>
            It&rsquo;s part of <Link href="/">Ark&nbsp;Industries</Link>.{" "}
          </span>
          <span>The first version is on the way.</span>
        </h1>
        <NotifyForm />
      </main>
    </div>
  );
}
