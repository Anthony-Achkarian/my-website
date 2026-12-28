import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "../components/SiteNav";
import SiteFooter from "../components/SiteFooter";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What Ark Industries collects on arkindustriestech.com, why, and how to delete it.",
};

export default function PrivacyPage() {
  return (
    <>
      <SiteNav />
      <main className="legal-page">
        <div className="container legal-inner">
          <h1>Privacy Policy</h1>
          <p className="legal-date">Last updated December 24, 2026</p>

          <p>
            This page explains what Ark Industries collects on arkindustriestech.com, why, and how to delete it. We
            don&apos;t sell personal information, and the site has no ads and no ad trackers.
          </p>

          <h2>What we collect</h2>
          <ul>
            <li>
              <strong>Accounts.</strong>{" "}
              When you sign in with Google, Apple, X or your email, we save your name, email
              address, profile photo if there is one, an ID that recognizes you the next time, and when you joined and
              last signed in. We never see your password. We don&apos;t read your posts or messages on those services,
              and we can&apos;t post for you.
            </li>
            <li>
              <strong>Your cart.</strong>{" "}
              It&apos;s kept in your browser. If you&apos;re signed in, it&apos;s also saved
              to your account.
            </li>
            <li>
              <strong>Orders.</strong>{" "}
              Your name, email, phone number, shipping address and what you bought. Stripe
              handles the payment, so we never see your full card number.
            </li>
            <li>
              <strong>Messages.</strong>{" "}
              What you send through the contact, careers, investor and Arkwright sign-up forms
              comes to us by email.
            </li>
            <li>
              <strong>Server logs.</strong>{" "}
              Our hosting company keeps standard technical records of visits, such as IP
              address and browser type, to run and protect the site.
            </li>
          </ul>

          <h2>How we use it</h2>
          <p>
            To sign you in, keep your cart, take payment, make and ship your order, show you your past orders, answer
            your messages, and stop fraud and abuse. Nothing else.
          </p>

          <h2>Cookies</h2>
          <p>
            We only use cookies that sign-in needs. One of them keeps you signed in for up to 90 days, unless you sign
            out first. The site doesn&apos;t track you across other websites, so it works the same whether or not your
            browser sends a &ldquo;Do Not Track&rdquo; signal.
          </p>

          <h2>Who else handles it</h2>
          <p>We share information only with the companies that run parts of the site for us:</p>
          <ul>
            <li>Vercel, which hosts the site, and Neon, which stores accounts and saved carts</li>
            <li>Stripe, which takes payments</li>
            <li>Printful, which makes and ships merch orders</li>
            <li>Resend, which delivers our emails</li>
          </ul>
          <p>We may also share information when the law requires it.</p>

          <h2>Your choices</h2>
          <p>
            You can change your name or delete your account at any time on your <Link href="/account">account page</Link>.
            Deleting it removes your profile, your sign-in and your saved cart right away. We keep records of past
            orders, because we need them for shipping, refunds and taxes. To see, correct or delete anything else we
            have about you, <Link href="/contact">contact us</Link>.
          </p>

          <h2>Children</h2>
          <p>This site isn&apos;t meant for children under 13, and we don&apos;t knowingly collect their information.</p>

          <h2>Changes</h2>
          <p>If this policy changes, we&apos;ll post the new version here with a new date.</p>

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
