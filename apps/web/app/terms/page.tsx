import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "../components/SiteNav";
import SiteFooter from "../components/SiteFooter";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The terms for using arkindustriestech.com and buying from Ark Industries.",
};

export default function TermsPage() {
  return (
    <>
      <SiteNav />
      <main className="legal-page">
        <div className="container legal-inner">
          <h1>Terms of Use</h1>
          <p className="legal-date">Last updated December 24, 2026</p>

          <p>
            These terms cover using arkindustriestech.com and buying from Ark Industries. By using the site, you agree to
            them.
          </p>

          <h2>Your account</h2>
          <p>
            Your account opens with your email, Google, Apple or X sign-in, so keep those secure. You can delete your
            account at any time on your <Link href="/account">account page</Link>. We may close accounts that are used
            for fraud or abuse, or to harm the site.
          </p>

          <h2>Orders</h2>
          <p>
            Prices are in US dollars, and you see the total before you pay. Stripe handles the payment. Merch is made to
            order by our print partner. If an item turns out to be unavailable or was priced by mistake, we may cancel
            the order and refund you. If something arrives damaged or wrong, <Link href="/contact">contact us</Link>.
          </p>

          <h2>What&apos;s on the site</h2>
          <p>
            The Ark name, logo, designs, text and images belong to Ark Industries or are used with permission. Please
            don&apos;t copy them without asking. Some pages describe products, software and research that are still in
            development and may change.
          </p>

          <h2>Using the site fairly</h2>
          <p>
            Please don&apos;t try to break into the site, overload it, collect other people&apos;s information from it, or
            use it for anything illegal.
          </p>

          <h2>No guarantees</h2>
          <p>
            We work to keep the site accurate and running, but it&apos;s provided as is. As far as the law allows, Ark
            Industries isn&apos;t responsible for indirect losses that come from using it. Nothing here limits rights you
            have by law as a customer.
          </p>

          <h2>Law and changes</h2>
          <p>
            California law applies to these terms. If they change, we&apos;ll post the new version here with a new date.
          </p>

          <h2>Contact</h2>
          <p>
            Questions? <Link href="/contact">Send us a message</Link>.
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
