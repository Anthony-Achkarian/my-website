import type { Metadata, Viewport } from "next";
import { Michroma } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import NotifyForm from "./NotifyForm";
import "./arkwright.css";

/** The logo is this typeface too, in heavier capitals. */
const michroma = Michroma({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-arkwright" });

const description =
  "Arkwright is AI medical billing software. It's part of Ark Industries, and the first version is on the way.";

export const metadata: Metadata = {
  title: { absolute: "Arkwright" },
  description,
  alternates: { canonical: "/arkwright" },
  openGraph: { type: "website", siteName: "Arkwright", title: "Arkwright", description, url: "/arkwright" },
  twitter: { card: "summary_large_image", title: "Arkwright", description },
};

export const viewport: Viewport = { themeColor: "#5c6f92", colorScheme: "dark" };

/**
 * Landing page for Arkwright, our medical billing software. It has its own look
 * and none of the Ark header, so it can move to its own domain as it is.
 */
export default function ArkwrightPage() {
  return (
    <div className={`arkwright ${michroma.variable}`}>
      <header>
        <Image className="arkwright-logo" src="/arkwright/logo.svg" alt="Arkwright" width={1928} height={167} priority />
      </header>

      <main>
        <h1 className="arkwright-statements">
          <span>Arkwright is AI medical billing software. </span>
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
