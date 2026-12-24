import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { signInMethods, type SignInMethod } from "../../lib/accounts";
import { currentAccount } from "../../lib/session";
import { authEnabled } from "../../lib/signin-config";
import SiteNav from "../components/SiteNav";
import SiteFooter from "../components/SiteFooter";
import { AccountExit, Avatar, NameForm } from "./AccountSettings";

export const metadata: Metadata = {
  title: "Account",
  robots: { index: false },
};

export const dynamic = "force-dynamic";

const METHOD_NAMES: Record<SignInMethod, string> = { google: "Google", apple: "Apple", x: "X", email: "email" };

export default async function AccountPage() {
  if (!authEnabled) notFound();
  const account = await currentAccount();
  if (!account) redirect("/signin?next=/account");

  const methods = (await signInMethods(account.id)).map((method) => METHOD_NAMES[method]);
  const since = account.createdAt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    timeZone: "America/Los_Angeles",
  });

  return (
    <>
      <SiteNav />
      <main className="orders-page">
        <div className="container account-inner">
          <h1>Account</h1>

          <section className="account-card">
            <div className="account-profile">
              <Avatar image={account.image} label={account.name ?? account.email ?? "A"} />
              <div>
                <h2>{account.name ?? account.email ?? "Your account"}</h2>
                {account.name && account.email && <p>{account.email}</p>}
                <p>Signs in with {new Intl.ListFormat("en-US").format(methods)}</p>
                <p>Member since {since}</p>
              </div>
            </div>
            <NameForm name={account.name} />
          </section>

          <nav className="account-links" aria-label="Your account">
            <Link href="/account/orders">
              My Orders <span aria-hidden="true">→</span>
            </Link>
            <Link href="/cart">
              Cart <span aria-hidden="true">→</span>
            </Link>
          </nav>

          <AccountExit />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
