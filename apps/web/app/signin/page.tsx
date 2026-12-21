import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, authEnabled } from "../../auth";
import SiteNav from "../components/SiteNav";
import SiteFooter from "../components/SiteFooter";
import SignInButton from "./SignInButton";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
};

/** Only paths on this site, so a link can't send people somewhere else after signing in. */
const safePath = (value: string | undefined) =>
  value && value.startsWith("/") && !value.startsWith("//") ? value : "/";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const target = safePath(next);

  if (authEnabled && (await auth())?.user) redirect(target);

  return (
    <>
      <SiteNav />
      <main className="signin-page">
        <div className="signin-card">
          <h1>Sign in</h1>
          {authEnabled ? (
            <>
              <p>Sign in to keep your cart on every device and see your orders.</p>
              {error && (
                <p className="signin-error" role="alert">
                  {error === "AccessDenied"
                    ? "That Google account couldn't be used. Please use one with a confirmed email."
                    : "Sign-in didn't work. Please try again."}
                </p>
              )}
              <SignInButton next={target} />
              <p className="signin-note">
                We only use your name, email and Google photo, to save your cart and show your orders.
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
