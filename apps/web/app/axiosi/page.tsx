import type { Metadata, Viewport } from "next";
import { Michroma } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import NotifyForm from "./NotifyForm";
import "./axiosi.css";

/** The logo is this typeface too, in heavier capitals. */
const michroma = Michroma({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-axiosi" });

const description =
  "Axiosi is AI medical billing software. It's part of Ark Industries, and the first version is on the way.";

export const metadata: Metadata = {
  title: { absolute: "Axiosi" },
  description,
  alternates: { canonical: "/axiosi" },
  openGraph: { type: "website", siteName: "Axiosi", title: "Axiosi", description, url: "/axiosi" },
  twitter: { card: "summary_large_image", title: "Axiosi", description },
};

export const viewport: Viewport = { themeColor: "#5c6f92", colorScheme: "dark" };

/**
 * Landing page for Axiosi, our medical billing software. It has its own look
 * and none of the Ark header, so it can move to its own domain as it is.
 */
export default function AxiosiPage() {
  return (
    <div className={`axiosi ${michroma.variable}`}>
      <header>
        <Image className="axiosi-logo" src="/axiosi/logo.svg" alt="Axiosi" width={1028} height={167} priority />
      </header>

      <main>
        <h1 className="axiosi-statements">
          <span>Axiosi is AI medical billing software. </span>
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
