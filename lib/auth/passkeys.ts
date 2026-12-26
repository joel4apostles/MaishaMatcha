import type { AuthenticationResponseJSON, AuthenticatorTransport, RegistrationResponseJSON } from "@simplewebauthn/server";
import type { Payload } from "payload";
import { query, sql } from "@/cms/db";
import { writeAudit } from "@/cms/audit";
import { deriveKey } from "@/lib/pos/token";
import { appSecret } from "@/lib/secret";
import { lockingUser, notify, sessionOpen, type SessionUser } from "./sessions";

/**
 * Passkeys (Face ID, fingerprint, security key) instead of the six-digit
 * code, always AFTER the password. The device signs a one-time challenge and
 * only for our own address, so a copied page gets nothing. We keep the public
 * key; the face or finger never leaves the device. The library is loaded only
 * when used, so the till and the public pages never pay for it.
 */
const lib = () => import("@simplewebauthn/server");
const CHALLENGE_MINUTES = 5;
export const MAX_PASSKEYS = 10;
type Purpose = "use" | "add";

/** Our address with and without www; the signature must come from one of them. */
export function relyingParty() {
  const url = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000");
  const id = url.hostname.replace(/^www\./, "");
  const port = url.port ? `:${url.port}` : "";
  return { id, origins: [id, `www.${id}`].map((host) => `${url.protocol}//${host}${port}`) };
}

async function keepChallenge(payload: Payload, user: SessionUser, purpose: Purpose, challenge: string) {
  await query(payload, sql`delete from payload.passkey_challenges where expires_at < now()`);
  await query(
    payload,
    sql`insert into payload.passkey_challenges (key, user_id, challenge, expires_at)
        values (${`${purpose}:${user._sid}`}, ${user.id}, ${challenge}, now() + make_interval(mins => ${CHALLENGE_MINUTES}))
        on conflict (key) do update set challenge = excluded.challenge, user_id = excluded.user_id, expires_at = excluded.expires_at`,
  );
}

/** Taken in one statement, before checking: right or wrong, it is spent. */
async function takeChallenge(payload: Payload, user: SessionUser, purpose: Purpose): Promise<string | null> {
  const [row] = await query(
    payload,
    sql`delete from payload.passkey_challenges where key = ${`${purpose}:${user._sid}`} and user_id = ${user.id} returning challenge, expires_at > now() as valid`,
  );
  return row?.valid === true ? String(row.challenge) : null;
}

const saved = (payload: Payload, userId: number) =>
  query(payload, sql`select id, credential_id, transports, label, created_at, last_used_at from payload.passkeys where user_id = ${userId} order by created_at`);
const transportsOf = (v: unknown) => (typeof v === "string" && v ? (v.split(",") as AuthenticatorTransport[]) : undefined);

export type PasskeyRow = { id: number; label: string; since: string; lastUsed: string | null };
export async function passkeysOf(payload: Payload, userId: number): Promise<PasskeyRow[]> {
  return (await saved(payload, userId)).map((r) => ({
    id: Number(r.id),
    label: String(r.label),
    since: new Date(r.created_at as string).toISOString(),
    lastUsed: r.last_used_at ? new Date(r.last_used_at as string).toISOString() : null,
  }));
}

/** What the browser needs to ask for the face or finger; null without passkeys. */
export async function passkeyQuestion(payload: Payload, user: SessionUser) {
  if (!user._sid) return null;
  const keys = await saved(payload, user.id);
  if (!keys.length) return null;
  const options = await (await lib()).generateAuthenticationOptions({
    rpID: relyingParty().id,
    userVerification: "required",
    allowCredentials: keys.map((k) => ({ id: String(k.credential_id), transports: transportsOf(k.transports) })),
  });
  await keepChallenge(payload, user, "use", options.challenge);
  return options;
}

const isResponse = (v: unknown): v is { id: string } => Boolean(v && typeof v === "object" && typeof (v as { id?: unknown }).id === "string" && (v as { id: string }).id.length < 1400);

export async function passkeyAnswer(payload: Payload, user: SessionUser, response: unknown): Promise<boolean> {
  if (!user._sid) return false;
  const expectedChallenge = await takeChallenge(payload, user, "use");
  if (!expectedChallenge || !isResponse(response)) return false;
  // Only this person's own passkeys count.
  const [key] = await query(payload, sql`select id, credential_id, public_key, counter, transports from payload.passkeys where user_id = ${user.id} and credential_id = ${response.id}`);
  if (!key) return false;
  const { id, origins } = relyingParty();
  try {
    const { verified, authenticationInfo } = await (await lib()).verifyAuthenticationResponse({
      response: response as unknown as AuthenticationResponseJSON,
      expectedChallenge,
      expectedOrigin: origins,
      expectedRPID: id,
      requireUserVerification: true,
      credential: {
        id: String(key.credential_id),
        publicKey: new Uint8Array(Buffer.from(String(key.public_key), "base64url")),
        counter: Number(key.counter),
        transports: transportsOf(key.transports),
      },
    });
    if (!verified) return false;
    // Still there (it may have been removed meanwhile), and never backwards.
    const used = await query(
      payload,
      sql`update payload.passkeys set counter = ${authenticationInfo.newCounter}, last_used_at = now(), updated_at = now()
          where id = ${Number(key.id)} and counter = ${Number(key.counter)} returning id`,
    );
    return used.length > 0;
  } catch {
    return false;
  }
}

/** An opaque handle for the device to file the passkey under; not the email. */
const handle = (userId: number) => new Uint8Array(Buffer.from(deriveKey(appSecret(), `passkey-user:${userId}`), "hex"));

export async function newPasskeyOptions(payload: Payload, user: SessionUser) {
  const keys = await saved(payload, user.id);
  if (!user._sid || keys.length >= MAX_PASSKEYS) return null;
  const options = await (await lib()).generateRegistrationOptions({
    rpName: "maisha matcha",
    rpID: relyingParty().id,
    userID: handle(user.id),
    userName: user.email ?? user.name ?? "maisha",
    userDisplayName: user.name ?? "",
    attestationType: "none",
    excludeCredentials: keys.map((k) => ({ id: String(k.credential_id), transports: transportsOf(k.transports) })),
    authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
  });
  await keepChallenge(payload, user, "add", options.challenge);
  return options;
}

export async function addPasskey(payload: Payload, user: SessionUser, response: unknown, label: string): Promise<boolean> {
  if (!user._sid) return false;
  const expectedChallenge = await takeChallenge(payload, user, "add");
  if (!expectedChallenge || !isResponse(response)) return false;
  const { id, origins } = relyingParty();
  try {
    const { verified, registrationInfo } = await (await lib()).verifyRegistrationResponse({
      response: response as unknown as RegistrationResponseJSON,
      expectedChallenge,
      expectedOrigin: origins,
      expectedRPID: id,
      requireUserVerification: true,
    });
    if (!verified || !registrationInfo) return false;
    const { credential } = registrationInfo;
    const transports = (credential.transports ?? []).filter((t) => /^[a-z-]{2,20}$/.test(t)).slice(0, 8).join(",");
    // Under the person's lock: not if the session or the authenticator has just gone.
    const rows = await lockingUser(payload, user.id, async (req) => (await sessionOpen(req, user)) ? query(
      payload,
      sql`insert into payload.passkeys (user_id, credential_id, public_key, counter, transports, label)
          select ${user.id}, ${credential.id}, ${Buffer.from(credential.publicKey).toString("base64url")}, ${credential.counter}, ${transports}, ${label}
          where (select count(*) from payload.passkeys where user_id = ${user.id}) < ${MAX_PASSKEYS}
            and exists (select 1 from payload.users where id = ${user.id} and totp_secret is not null)
          on conflict (credential_id) do nothing returning id`,
      req,
    ) : []);
    if (!rows.length) return false;
  } catch {
    return false;
  }
  await writeAudit({ payload }, { action: "staff.passkey-added", entity: "users", entityId: user.id, actorId: user.id, reason: label });
  await notify(user, "passkey-added", label);
  return true;
}

export async function removePasskey(payload: Payload, user: SessionUser, id: number): Promise<boolean> {
  const [row] = await query(payload, sql`delete from payload.passkeys where id = ${id} and user_id = ${user.id} returning label`);
  if (!row) return false;
  await writeAudit({ payload }, { action: "staff.passkey-removed", entity: "users", entityId: user.id, actorId: user.id, reason: String(row.label) });
  await notify(user, "passkey-removed", String(row.label));
  return true;
}
