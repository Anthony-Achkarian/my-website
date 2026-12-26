import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { Resend } from "resend";
import { query } from "./db";
import { AUTH_SECRET, EMAIL_FROM } from "./signin-config";

const CODE_MINUTES = 10;
const MAX_TRIES = 5;
/** Codes one address, and one internet connection, can ask for in an hour. */
const MAX_PER_EMAIL = 5;
const MAX_PER_IP = 20;

/** Only fingerprints are stored, so nobody reading the database can sign in with them. */
const hash = (...parts: string[]) => createHmac("sha256", AUTH_SECRET).update(parts.join("|")).digest("hex");

function emailBody(code: string) {
  return {
    subject: `${code} is your Ark Industries code`,
    text: `Your Ark Industries sign-in code is ${code}\n\nIt works for ${CODE_MINUTES} minutes. If you didn't ask for it, you can ignore this email.`,
    html: `
      <div style="background:#074884;padding:40px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
        <div style="max-width:440px;margin:0 auto;text-align:center;color:#ffffff;">
          <img src="https://arkindustriestech.com/ark/logo-email.png" alt="Ark Industries" width="130" style="display:block;margin:0 auto 32px;border:0;" />
          <p style="margin:0 0 14px;font-size:16px;color:#ffffff;">Your sign-in code</p>
          <p style="margin:0 0 26px;font-size:38px;font-weight:700;letter-spacing:8px;color:#ffffff;">${code}</p>
          <p style="margin:0;font-size:14px;line-height:1.6;color:#dbe8f5;">It works for ${CODE_MINUTES} minutes.<br />If you didn&rsquo;t ask for it, you can ignore this email.</p>
        </div>
      </div>`,
  };
}

/** Emails a new 6-digit code. "wait" means too many were asked for in the last hour. */
export async function sendSignInCode(email: string, ip: string): Promise<"sent" | "wait" | "failed"> {
  const ipHash = hash("ip", ip);
  await query(`DELETE FROM sign_in_codes WHERE created_at < now() - interval '1 day'`);
  const [recent] = await query<{ by_email: number; by_ip: number }>(
    `SELECT count(*) FILTER (WHERE email = $1)::int AS by_email, count(*) FILTER (WHERE ip_hash = $2)::int AS by_ip
     FROM sign_in_codes WHERE created_at > now() - interval '1 hour'`,
    [email, ipHash]
  );
  if (recent.by_email >= MAX_PER_EMAIL || recent.by_ip >= MAX_PER_IP) return "wait";

  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await query(
    `INSERT INTO sign_in_codes (email, code_hash, ip_hash, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(mins => $4))`,
    [email, hash("code", email, code), ipHash, CODE_MINUTES]
  );

  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: EMAIL_FROM,
    to: email,
    ...emailBody(code),
  });
  if (error) {
    console.error("Couldn't send a sign-in code:", error);
    return "failed";
  }
  return "sent";
}

/** Whether this is the newest code sent to the address. A code works once, for ten minutes and five tries. */
export async function checkSignInCode(email: string, code: string): Promise<boolean> {
  if (!/^\d{6}$/.test(code)) return false;
  // The try is counted before comparing, so guesses sent all at once can't get past the limit.
  const [row] = await query<{ id: string; code_hash: string }>(
    `UPDATE sign_in_codes SET tries = tries + 1
     WHERE tries < $2 AND id = (
       SELECT id FROM sign_in_codes
       WHERE email = $1 AND used_at IS NULL AND expires_at > now()
       ORDER BY created_at DESC LIMIT 1
     )
     RETURNING id, code_hash`,
    [email, MAX_TRIES]
  );
  if (!row || !timingSafeEqual(Buffer.from(row.code_hash), Buffer.from(hash("code", email, code)))) return false;
  const used = await query(`UPDATE sign_in_codes SET used_at = now() WHERE id = $1 AND used_at IS NULL RETURNING id`, [
    row.id,
  ]);
  return used.length === 1;
}
