"use server";

import { revalidatePath } from "next/cache";
import Stripe from "stripe";
import { deleteAccount, renameAccount } from "../../lib/accounts";
import { currentAccount } from "../../lib/session";

/** Saves the name and returns it as stored, or undefined if that failed. */
export async function saveName(name: string): Promise<{ name: string | null } | undefined> {
  try {
    const account = await currentAccount();
    if (!account) return undefined;
    const saved = await renameAccount(account.id, String(name));
    revalidatePath("/account");
    return { name: saved };
  } catch (err) {
    console.error("Couldn't save the name:", err);
    return undefined;
  }
}

/** Deletes the profile, sign-in methods and saved cart, and the details Stripe keeps for faster checkout. */
export async function removeAccount(): Promise<boolean> {
  try {
    const account = await currentAccount();
    if (!account) return false;
    if (account.stripeCustomerId) {
      // Past payments stay in Stripe; this only removes the saved name, email and address.
      await new Stripe(process.env.STRIPE_SECRET_KEY!).customers.del(account.stripeCustomerId).catch((err) => {
        if (!(err instanceof Stripe.errors.StripeInvalidRequestError && err.code === "resource_missing")) throw err;
      });
    }
    await deleteAccount(account);
    return true;
  } catch (err) {
    console.error("Couldn't delete the account:", err);
    return false;
  }
}
