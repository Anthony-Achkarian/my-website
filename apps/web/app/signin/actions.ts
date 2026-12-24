"use server";

import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { signIn } from "../../auth";
import { normalizeEmail } from "../../lib/accounts";
import { sendSignInCode } from "../../lib/email-codes";
import { safePath } from "../../lib/safe-path";
import { signInOptions } from "../../lib/signin-config";

export type Result = { ok: true } | { ok: false; error: string };

const failed = (error: string): Result => ({ ok: false, error });

/** Sends the person to Google, Apple or X; they come back to `next` signed in. */
export async function continueWith(form: FormData): Promise<void> {
  const provider = form.get("provider");
  if ((provider === "google" || provider === "apple" || provider === "x") && signInOptions[provider]) {
    await signIn(provider, { redirectTo: safePath(form.get("next")) });
  }
}

export async function sendCode(value: string): Promise<Result> {
  const email = normalizeEmail(value);
  if (!signInOptions.email) return failed("Email sign-in isn't available right now.");
  if (!email) return failed("Please enter a valid email address.");
  try {
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
    const result = await sendSignInCode(email, ip);
    if (result === "sent") return { ok: true };
    if (result === "wait") return failed("That's a lot of codes. Please wait an hour before asking for another.");
  } catch (err) {
    console.error("Couldn't create a sign-in code:", err);
  }
  return failed("The code couldn't be sent. Please try again.");
}

export async function confirmCode(email: string, code: string): Promise<Result> {
  if (!signInOptions.email) return failed("Email sign-in isn't available right now.");
  try {
    await signIn("email", { email: String(email), code: String(code), redirect: false });
    return { ok: true };
  } catch (err) {
    if (err instanceof AuthError && err.type === "CredentialsSignin") {
      return failed("That code didn't work. Check the newest email, or send a new code.");
    }
    console.error("Email sign-in failed:", err);
    return failed("Sign-in didn't work. Please try again.");
  }
}
