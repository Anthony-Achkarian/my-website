import { NextRequest, NextResponse } from "next/server";
import { auth, authEnabled } from "../../../auth";
import { kvEnabled, kvGet, kvSet } from "../../../lib/kv";
import { sanitizeCart } from "../../../lib/cart";

export const dynamic = "force-dynamic";

/** Saved carts are dropped after 90 days without a change. */
const CART_TTL_SECONDS = 60 * 60 * 24 * 90;

async function signedInUser() {
  if (!authEnabled) return null;
  const session = await auth();
  return session?.user?.id ? session.user : null;
}

const cartKey = (userId: string) => `cart:${userId}`;

/**
 * Everything the page needs at load: whether sign-in is on, who is signed in,
 * and (when signed in and the database is set up) their saved cart.
 */
export async function GET() {
  const user = await signedInUser();
  let saved: ReturnType<typeof sanitizeCart> | null = null;
  if (user?.id && kvEnabled) {
    try {
      saved = sanitizeCart(JSON.parse((await kvGet(cartKey(user.id))) ?? "[]"));
    } catch (err) {
      console.error("Couldn't read saved cart:", err);
    }
  }
  return NextResponse.json(
    {
      authEnabled,
      user: user ? { name: user.name ?? null, image: user.image ?? null } : null,
      saved,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/** Saves the signed-in person's cart. */
export async function PUT(request: NextRequest) {
  const user = await signedInUser();
  if (!user?.id) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (!kvEnabled) return NextResponse.json({ error: "Cart saving isn't set up" }, { status: 503 });

  let body: { items?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    await kvSet(cartKey(user.id), JSON.stringify(sanitizeCart(body.items)), CART_TTL_SECONDS);
  } catch (err) {
    console.error("Couldn't save cart:", err);
    return NextResponse.json({ error: "Couldn't save cart" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
