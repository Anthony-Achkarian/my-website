import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

/**
 * Sign in with Google (Auth.js). It switches on once the Google keys and a
 * secret are set in Vercel's environment variables; until then the site shows
 * no sign-in button and every sign-in route answers 404.
 */
export const authEnabled = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET && process.env.AUTH_SECRET
);

export const { handlers, auth } = NextAuth({
  providers: [Google],
  // Sessions live in a signed, encrypted cookie, so no user table is needed.
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  trustHost: true,
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    // Only Google accounts with a confirmed email, since orders are matched by email.
    signIn({ account, profile }) {
      if (account?.provider === "google") return profile?.email_verified === true;
      return false;
    },
    // Google's stable account id, used to key the saved cart.
    jwt({ token, profile }) {
      if (profile?.sub) token.uid = profile.sub;
      return token;
    },
    session({ session, token }) {
      const uid = typeof token.uid === "string" ? token.uid : token.sub;
      if (uid && session.user) session.user.id = uid;
      return session;
    },
  },
});
