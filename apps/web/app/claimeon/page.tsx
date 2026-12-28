import type { Metadata, Viewport } from "next";
import { Michroma } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import NotifyForm from "./NotifyForm";
import "./claimeon.css";

/** The logo is this typeface too, in heavier capitals. */
const michroma = Michroma({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-claimeon" });

const description =
  "Claimeon is AI medical billing software. It's part of Ark Industries, and the first version is on the way.";

export const metadata: Metadata = {
  title: { absolute: "Claimeon" },
  description,
  alternates: { canonical: "/claimeon" },
  openGraph: { type: "website", siteName: "Claimeon", title: "Claimeon", description, url: "/claimeon" },
  twitter: { card: "summary_large_image", title: "Claimeon", description },
};

export const viewport: Viewport = { themeColor: "#5c6f92", colorScheme: "dark" };

/**
 * Landing page for Claimeon, our medical billing software. It has its own look
 * and none of the Ark header, so it can move to its own domain as it is.
 */
export default function ClaimeonPage() {
  return (
    <div className={`claimeon ${michroma.variable}`}>
      <header>
        <Image className="claimeon-logo" src="/claimeon/logo.svg" alt="Claimeon" width={1610} height={167} priority />
      </header>

      <main>
        <h1 className="claimeon-statements">
          <span>Claimeon is AI medical billing software. </span>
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
