import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAccount } from "../../lib/session";
import { safePath } from "../../lib/safe-path";
import { authEnabled, signInOptions } from "../../lib/signin-config";
import SiteNav from "../components/SiteNav";
import SiteFooter from "../components/SiteFooter";
import SignInForm from "./SignInForm";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
};

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const target = safePath(next);

  // If the database can't be reached, still show the page rather than an error.
  const account = await currentAccount().catch(() => null);
  if (account) redirect(target);

  return (
    <>
      <SiteNav />
      <main className="signin-page">
        <div className="signin-card">
          <h1>Sign in</h1>
          {authEnabled ? (
            <>
              {error && (
                <p className="signin-error" role="alert">
                  {error === "AccessDenied"
                    ? "That Google account's email isn't confirmed yet. Please try another way to sign in."
                    : "Sign-in was canceled or didn't work. Please try again."}
                </p>
              )}
              <SignInForm options={signInOptions} next={target} />
              <p className="signin-note">
                By continuing, you agree to our <Link href="/terms">Terms</Link> and{" "}
                <Link href="/privacy">Privacy Policy</Link>.
              </p>
            </>
          ) : (
            <>
              <p>Accounts are coming soon. You can still shop and check out without one.</p>
              <Link href="/merch" className="btn-primary">
                Shop merch →
              </Link>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
