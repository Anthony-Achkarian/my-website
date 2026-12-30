import type { Metadata, Viewport } from "next";
import { Michroma } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import NotifyForm from "./NotifyForm";
import "./atto.css";

/** The logo is this typeface too, in heavier capitals. */
const michroma = Michroma({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-atto" });

const description =
  "Atto is AI medical billing software. It's part of Ark Industries, and the first version is on the way.";

export const metadata: Metadata = {
  title: { absolute: "Atto" },
  description,
  alternates: { canonical: "/atto" },
  openGraph: { type: "website", siteName: "Atto", title: "Atto", description, url: "/atto" },
  twitter: { card: "summary_large_image", title: "Atto", description },
};

export const viewport: Viewport = { themeColor: "#5c6f92", colorScheme: "dark" };

/**
 * Landing page for Atto, our medical billing software. It has its own look
 * and none of the Ark header, so it can move to its own domain as it is.
 */
export default function AttoPage() {
  return (
    <div className={`atto ${michroma.variable}`}>
      <header>
        <Image className="atto-logo" src="/atto/logo.svg" alt="Atto" width={806} height={167} priority />
      </header>

      <main>
        <h1 className="atto-statements">
          <span>Atto is AI medical billing software. </span>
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
