import type { Metadata, Viewport } from "next";
import { Michroma } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import NotifyForm from "./NotifyForm";
import "./axiom.css";

/** Wide and squared off, like the letters in the logo. */
const michroma = Michroma({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-axiom" });

const description =
  "Axiom is building AI medical billing software. It's part of Ark Industries, and the first version is on the way.";

export const metadata: Metadata = {
  title: { absolute: "Axiom" },
  description,
  alternates: { canonical: "/axiom" },
  openGraph: { type: "website", siteName: "Axiom", title: "Axiom", description, url: "/axiom" },
  twitter: { card: "summary_large_image", title: "Axiom", description },
};

export const viewport: Viewport = { themeColor: "#5c6f92", colorScheme: "dark" };

/**
 * Our software company's landing page. It has its own look and none of the Ark
 * header, so it can move to axiomlabs.com as it is once we own that domain.
 */
export default function AxiomPage() {
  return (
    <div className={`axiom ${michroma.variable}`}>
      <header>
        <Image className="axiom-logo" src="/axiom/logo-small.svg" alt="Axiom" width={687} height={661} priority />
      </header>

      <main>
        {/* An axiom is a plain statement taken as true. The page is three of them. */}
        <h1 className="axiom-statements">
          <span>Axiom is building AI medical billing software. </span>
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
