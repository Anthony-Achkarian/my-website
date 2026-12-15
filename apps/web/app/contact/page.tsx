import type { Metadata } from "next";
import SiteNav from "../components/SiteNav";
import SiteFooter from "../components/SiteFooter";
import ContactForm from "./ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with Ark Industries.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <SiteNav />

      <main className="cta-section contact-page">
        <div className="cta-content">
          <h1>Let&apos;s Build the Future Together.</h1>
          <p>AI products, robotics partnerships, real estate ventures — let&apos;s talk.</p>
          <ContactForm />
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
