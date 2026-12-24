import { sanitizeCart, type CartItem } from "./cart";
import { query } from "./db";

export type SignInMethod = "google" | "apple" | "x" | "email";

export type Account = {
  id: string;
  /** Always confirmed by its owner. Null when X didn't share one. */
  email: string | null;
  name: string | null;
  image: string | null;
  stripeCustomerId: string | null;
  createdAt: Date;
};

type AccountRow = {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
  stripe_customer_id: string | null;
  created_at: Date;
};

const COLUMNS = "id, email, name, image, stripe_customer_id, created_at";
const MAX_NAME = 80;

const toAccount = (row: AccountRow): Account => ({
  id: row.id,
  email: row.email,
  name: row.name,
  image: row.image,
  stripeCustomerId: row.stripe_customer_id,
  createdAt: new Date(row.created_at),
});

/** Lower-cased address, or null if it isn't one. */
export function normalizeEmail(value: unknown): string | null {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

const cleanName = (value: string | null | undefined) =>
  value?.replace(/\s+/g, " ").trim().slice(0, MAX_NAME) || null;

/**
 * The account of someone who just signed in, created the first time.
 *
 * A method that was used before always opens the same account. A new method
 * joins the account with the same email, so Google today and an email code
 * tomorrow lead to one cart and one list of orders. That is safe only because
 * every method passes on nothing but emails its owner has confirmed (auth.ts).
 */
export async function accountForSignIn(login: {
  provider: SignInMethod;
  providerId: string;
  email: string | null;
  name?: string | null;
  image?: string | null;
}): Promise<Account> {
  const email = normalizeEmail(login.email);
  const name = cleanName(login.name);
  const image = login.image || null;

  const [known] = await query<{ user_id: string }>(
    `SELECT user_id FROM sign_in_methods WHERE provider = $1 AND provider_id = $2`,
    [login.provider, login.providerId]
  );
  let id = known?.user_id;

  if (!id) {
    const [person] = await query<{ id: string }>(
      `INSERT INTO users (email, name, image) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET last_sign_in_at = now()
       RETURNING id`,
      [email, name, image]
    );
    const [method] = await query<{ user_id: string }>(
      `INSERT INTO sign_in_methods (provider, provider_id, user_id) VALUES ($1, $2, $3)
       ON CONFLICT (provider, provider_id) DO UPDATE SET provider = EXCLUDED.provider
       RETURNING user_id`,
      [login.provider, login.providerId, person.id]
    );
    id = method.user_id;
  }

  // Fill in what's missing, but keep a name the person typed in themselves.
  const [row] = await query<AccountRow>(
    `UPDATE users SET
       email = COALESCE(email, (SELECT $2::text WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = $2::text))),
       name = COALESCE(name, $3),
       image = COALESCE($4, image),
       last_sign_in_at = now()
     WHERE id = $1
     RETURNING ${COLUMNS}`,
    [id, email, name, image]
  );
  return toAccount(row);
}

export async function getAccount(id: string): Promise<Account | null> {
  const [row] = await query<AccountRow>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
  return row ? toAccount(row) : null;
}

export async function signInMethods(id: string): Promise<SignInMethod[]> {
  const rows = await query<{ provider: SignInMethod }>(
    `SELECT DISTINCT provider FROM sign_in_methods WHERE user_id = $1 ORDER BY provider`,
    [id]
  );
  return rows.map((row) => row.provider);
}

export async function renameAccount(id: string, name: string): Promise<string | null> {
  const [row] = await query<{ name: string | null }>(`UPDATE users SET name = $2 WHERE id = $1 RETURNING name`, [
    id,
    cleanName(name),
  ]);
  return row?.name ?? null;
}

/** Removes the profile, the sign-in methods and the saved cart. */
export async function deleteAccount(account: Account): Promise<void> {
  if (account.email) await query(`DELETE FROM sign_in_codes WHERE email = $1`, [account.email]);
  await query(`DELETE FROM users WHERE id = $1`, [account.id]);
}

export async function saveStripeCustomer(id: string, customerId: string | null): Promise<void> {
  await query(`UPDATE users SET stripe_customer_id = $2 WHERE id = $1`, [id, customerId]);
}

export async function getCart(id: string): Promise<CartItem[]> {
  const [row] = await query<{ items: unknown }>(`SELECT items FROM carts WHERE user_id = $1`, [id]);
  return sanitizeCart(row?.items);
}

export async function saveCart(id: string, items: CartItem[]): Promise<void> {
  await query(
    `INSERT INTO carts (user_id, items) VALUES ($1, $2::jsonb)
     ON CONFLICT (user_id) DO UPDATE SET items = EXCLUDED.items, updated_at = now()`,
    [id, JSON.stringify(items)]
  );
}
