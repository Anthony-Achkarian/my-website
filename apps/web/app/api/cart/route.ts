import { NextRequest, NextResponse } from "next/server";
import { getCart, saveCart } from "../../../lib/accounts";
import { sanitizeCart, type CartItem } from "../../../lib/cart";
import { currentAccount } from "../../../lib/session";
import { authEnabled } from "../../../lib/signin-config";

export const dynamic = "force-dynamic";

/** Everything the page needs at load: whether sign-in is on, who is signed in, and their saved cart. */
export async function GET() {
  let user: { id: string; name: string | null } | null = null;
  let saved: CartItem[] | null = null;
  try {
    const account = await currentAccount();
    if (account) {
      user = { id: account.id, name: account.name };
      saved = await getCart(account.id);
    }
  } catch (err) {
    console.error("Couldn't read the account:", err);
  }
  return NextResponse.json({ authEnabled, user, saved }, { headers: { "Cache-Control": "no-store" } });
}

/** Saves the signed-in person's cart. */
export async function PUT(request: NextRequest) {
  let body: { items?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  try {
    const account = await currentAccount();
    if (!account) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    await saveCart(account.id, sanitizeCart(body.items));
  } catch (err) {
    console.error("Couldn't save cart:", err);
    return NextResponse.json({ error: "Couldn't save cart" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
