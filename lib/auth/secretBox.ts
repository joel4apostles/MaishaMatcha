import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { appSecret } from "@/lib/secret";
import { deriveKey } from "@/lib/pos/token";

/**
 * Authenticator secrets are stored encrypted (AES-256-GCM), with a key
 * derived from PAYLOAD_SECRET: a copy of the database alone cannot produce
 * sign-in codes. Rows saved before 2026-12-25 are plain text; they still work
 * and are encrypted at that person's next code (lib/auth/sessions.ts).
 * Changing PAYLOAD_SECRET makes them unreadable: everyone then sets their
 * code up again (HANDOFF.md, "Lost phone").
 */
const PREFIX = "enc:v1:";
const key = () => Buffer.from(deriveKey(appSecret(), "totp-secret"), "hex");

export const isSealed = (value: string) => value.startsWith(PREFIX);

export function seal(value: string): string {
  if (isSealed(value)) return value;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/**
 * Unreadable values come back as they are, never empty: an account whose
 * secret cannot be opened must not look like one without a code.
 */
export function open(value: string): string {
  if (!isSealed(value)) return value;
  try {
    const raw = Buffer.from(value.slice(PREFIX.length), "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return value;
  }
}
