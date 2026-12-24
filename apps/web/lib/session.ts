import { cache } from "react";
import { auth } from "../auth";
import { getAccount, type Account } from "./accounts";
import { authEnabled } from "./signin-config";

/** Who is signed in, or null. A cookie from an account that has since been deleted counts as signed out. */
export const currentAccount = cache(async (): Promise<Account | null> => {
  if (!authEnabled) return null;
  const session = await auth();
  return session?.user?.id ? getAccount(session.user.id) : null;
});
