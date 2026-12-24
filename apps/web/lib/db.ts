import { neon } from "@neondatabase/serverless";

/**
 * The customer database: Postgres on Neon, connected in Vercel's Storage tab,
 * which sets DATABASE_URL. Until then the site works as before and sign-in
 * stays off.
 */
const CONNECTION = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

export const dbEnabled = Boolean(CONNECTION);

/** Run once per server start, so there are no tables to set up by hand. */
const SCHEMA = [
  // Two servers starting at the same moment take turns.
  `SELECT pg_advisory_xact_lock(727501)`,
  `CREATE TABLE IF NOT EXISTS users (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     email text UNIQUE,
     name text,
     image text,
     stripe_customer_id text,
     created_at timestamptz NOT NULL DEFAULT now(),
     last_sign_in_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS sign_in_methods (
     provider text NOT NULL,
     provider_id text NOT NULL,
     user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     created_at timestamptz NOT NULL DEFAULT now(),
     PRIMARY KEY (provider, provider_id)
   )`,
  `CREATE TABLE IF NOT EXISTS carts (
     user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     items jsonb NOT NULL,
     updated_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS sign_in_codes (
     id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
     email text NOT NULL,
     code_hash text NOT NULL,
     ip_hash text NOT NULL,
     tries integer NOT NULL DEFAULT 0,
     created_at timestamptz NOT NULL DEFAULT now(),
     expires_at timestamptz NOT NULL,
     used_at timestamptz
   )`,
  `CREATE INDEX IF NOT EXISTS sign_in_codes_email ON sign_in_codes (email, created_at)`,
];

let client: ReturnType<typeof neon> | null = null;
let schema: Promise<unknown> | null = null;

export async function query<Row>(text: string, params: unknown[] = []): Promise<Row[]> {
  const sql = (client ??= neon(CONNECTION!));
  schema ??= sql.transaction(SCHEMA.map((statement) => sql.query(statement)));
  try {
    await schema;
  } catch (err) {
    schema = null; // Try again on the next request.
    throw err;
  }
  return (await sql.query(text, params)) as Row[];
}
