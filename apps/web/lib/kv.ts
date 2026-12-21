/**
 * The small database that keeps signed-in carts: Upstash Redis, through its
 * REST API (no extra package). Vercel's Upstash integration sets the KV_*
 * variables; a direct Upstash setup uses the UPSTASH_* ones.
 */
const REST_URL = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

export const kvEnabled = Boolean(REST_URL && REST_TOKEN);

async function command(args: (string | number)[]): Promise<unknown> {
  const res = await fetch(REST_URL!, {
    method: "POST",
    headers: { Authorization: `Bearer ${REST_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Redis ${args[0]} failed (${res.status})`);
  return ((await res.json()) as { result?: unknown }).result ?? null;
}

export async function kvGet(key: string): Promise<string | null> {
  const value = await command(["GET", key]);
  return typeof value === "string" ? value : null;
}

export async function kvSet(key: string, value: string, ttlSeconds?: number): Promise<void> {
  await command(ttlSeconds ? ["SET", key, value, "EX", ttlSeconds] : ["SET", key, value]);
}
