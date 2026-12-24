import { hkdfSync } from "node:crypto";
import { appleClientSecret } from "./apple";
import { dbEnabled } from "./db";
import type { SignInMethod } from "./accounts";

const env = process.env;

/**
 * Signs the session cookie and hashes email codes. Made from the Stripe key
 * unless AUTH_SECRET is set, so there is one less value to set up; replacing
 * the Stripe key signs everyone out once.
 */
export const AUTH_SECRET =
  env.AUTH_SECRET ||
  (env.STRIPE_SECRET_KEY
    ? Buffer.from(hkdfSync("sha256", env.STRIPE_SECRET_KEY, "", "ark-industries sign-in", 32)).toString("base64url")
    : "");

/** Set to true once arkindustriestech.com is verified in Resend; until then it can't email customers. */
const EMAIL_DOMAIN_VERIFIED = false;

export const EMAIL_FROM =
  env.SIGNIN_EMAIL_FROM || (EMAIL_DOMAIN_VERIFIED ? "Ark Industries <signin@arkindustriestech.com>" : "");

export const APPLE_CLIENT_SECRET = appleClientSecret({
  clientId: env.AUTH_APPLE_ID,
  teamId: env.AUTH_APPLE_TEAM_ID,
  keyId: env.AUTH_APPLE_KEY_ID,
  privateKey: env.AUTH_APPLE_PRIVATE_KEY,
});

const ready = dbEnabled && Boolean(AUTH_SECRET);

/** The ways to sign in. Each one appears on the site by itself once its keys are in Vercel. */
export const signInOptions: Record<SignInMethod, boolean> = {
  google: ready && Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET),
  apple: ready && Boolean(APPLE_CLIENT_SECRET),
  x: ready && Boolean(env.AUTH_X_ID && env.AUTH_X_SECRET),
  email: ready && Boolean(env.RESEND_API_KEY && EMAIL_FROM),
};

export const authEnabled = Object.values(signInOptions).some(Boolean);
