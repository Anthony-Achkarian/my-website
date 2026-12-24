import NextAuth, { type NextAuthConfig } from "next-auth";
import Apple from "next-auth/providers/apple";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Twitter from "next-auth/providers/twitter";
import { accountForSignIn, normalizeEmail, type SignInMethod } from "./lib/accounts";
import { checkSignInCode } from "./lib/email-codes";
import { APPLE_CLIENT_SECRET, AUTH_SECRET, signInOptions } from "./lib/signin-config";

/**
 * Sign in with Google, Apple, X or an emailed code (Auth.js). Each one is on
 * only when its keys are set (lib/signin-config.ts). People, their sign-in
 * methods and their carts are kept in the database (lib/accounts.ts); the
 * session cookie holds nothing but the account's id.
 */
const env = process.env;

const isTrue = (value: unknown) => value === true || value === "true";

const providers: NextAuthConfig["providers"] = [];

if (signInOptions.google) {
  providers.push(Google({ clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET }));
}

if (signInOptions.apple) {
  providers.push(
    Apple({
      clientId: env.AUTH_APPLE_ID,
      clientSecret: APPLE_CLIENT_SECRET!,
      // Apple sends the name only the very first time, next to the profile.
      profile: ({ sub, email, email_verified, user }) => ({
        id: sub,
        name: [user?.name?.firstName, user?.name?.lastName].filter(Boolean).join(" ") || null,
        email: isTrue(email_verified) ? email : null,
      }),
    })
  );
}

if (signInOptions.x) {
  providers.push(
    Twitter({
      id: "x",
      name: "X",
      clientId: env.AUTH_X_ID,
      clientSecret: env.AUTH_X_SECRET,
      authorization: "https://x.com/i/oauth2/authorize?scope=users.read tweet.read users.email",
      userinfo: "https://api.x.com/2/users/me?user.fields=profile_image_url,confirmed_email",
      profile({ data }: { data: { id: string; name?: string; profile_image_url?: string; confirmed_email?: string } }) {
        return {
          id: data.id,
          name: data.name ?? null,
          email: data.confirmed_email ?? null,
          image: data.profile_image_url?.replace("_normal.", "_400x400.") ?? null,
        };
      },
    })
  );
}

if (signInOptions.email) {
  providers.push(
    Credentials({
      id: "email",
      name: "Email",
      credentials: { email: {}, code: {} },
      async authorize({ email, code }) {
        const address = normalizeEmail(email);
        if (!address || !(await checkSignInCode(address, String(code ?? "")))) return null;
        return { id: address, email: address };
      },
    })
  );
}

// Apple returns people with a form sent from its own site. Browsers leave out
// "lax" cookies there, so the short-lived ones that prove the sign-in started
// here have to be "none". The session cookie itself stays "lax".
const crossSite = { httpOnly: true, path: "/", sameSite: "none", secure: true } as const;

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  secret: AUTH_SECRET,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 90 },
  trustHost: true,
  pages: { signIn: "/signin", error: "/signin" },
  ...(signInOptions.apple && {
    cookies: {
      state: { options: { ...crossSite, maxAge: 60 * 15 } },
      nonce: { options: crossSite },
      callbackUrl: { options: crossSite },
    },
  }),
  callbacks: {
    // Accounts are joined by email, so Google has to vouch for it.
    signIn: ({ account, profile }) => account?.provider !== "google" || profile?.email_verified === true,
    async jwt({ token, account, user }) {
      if (!account) return token; // Already signed in.
      const person = await accountForSignIn({
        provider: account.provider as SignInMethod,
        providerId: account.providerAccountId,
        email: user.email ?? null,
        name: user.name,
        image: user.image,
      });
      return { uid: person.id };
    },
    session({ session, token }) {
      return { expires: session.expires, user: { id: typeof token.uid === "string" ? token.uid : undefined } };
    },
  },
});
