import { createPrivateKey, sign } from "node:crypto";

const DAY = 60 * 60 * 24;

/**
 * Apple has no fixed client secret: it is a token signed with the site's
 * private key, good for six months at most. It's made fresh each time a server
 * starts, so it never needs renewing by hand. Null when a value is missing or
 * the key can't be read.
 */
export function appleClientSecret({
  clientId,
  teamId,
  keyId,
  privateKey,
}: {
  clientId?: string;
  teamId?: string;
  keyId?: string;
  privateKey?: string;
}): string | null {
  if (!clientId || !teamId || !keyId || !privateKey) return null;
  try {
    // Pasting the .p8 file can lose its line breaks, so rebuild them.
    const body = privateKey.replace(/-----[^-]+-----|\\n|\s/g, "");
    const key = createPrivateKey(`-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----\n`);

    const now = Math.floor(Date.now() / 1000);
    const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString("base64url");
    const unsigned = [
      encode({ alg: "ES256", kid: keyId }),
      encode({ iss: teamId, iat: now, exp: now + 150 * DAY, aud: "https://appleid.apple.com", sub: clientId }),
    ].join(".");
    const signature = sign("sha256", Buffer.from(unsigned), { key, dsaEncoding: "ieee-p1363" });
    return `${unsigned}.${signature.toString("base64url")}`;
  } catch (err) {
    console.error("Sign in with Apple is off: AUTH_APPLE_PRIVATE_KEY can't be read.", err);
    return null;
  }
}
