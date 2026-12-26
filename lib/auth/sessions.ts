import { createHmac, randomInt } from "node:crypto";
import { APIError, type Payload, type PayloadRequest } from "payload";
import { query, sql } from "@/cms/db";
import { writeAudit } from "@/cms/audit";
import { emailFrame, escapeHtml, sendEmail } from "@/lib/email";
import { newDeviceToken, deriveKey, sha256 } from "@/lib/pos/token";
import { appSecret } from "@/lib/secret";
import { FRESH_CODE_MESSAGE } from "./messages";
import { deviceLabel } from "./device";
import { isSealed, seal } from "./secretBox";

/**
 * What we remember about each back-office session (security additions,
 * 2026-12-25): which device it came from, and when it last gave an
 * authenticator code. Payload keeps the sessions themselves
 * (payload.users_sessions); `sign_ins` is keyed by the same session id.
 */
export type SessionUser = { id: number; email?: string; name?: string; collection?: string; _sid?: string };

/** A code counts for sensitive actions during this long. */
export const FRESH_MINUTES = 10;
/** However active, a session ends after this long. */
export const MAX_SESSION_HOURS = 12;
export const BACKUP_CODES = 10;

/** Pass `req` inside a transaction, so it never waits for a second connection. */
export async function hasFreshCode(payload: Payload, user: SessionUser | null | undefined, req?: PayloadRequest): Promise<boolean> {
  if (!user?._sid) return false;
  const rows = await query(
    payload,
    sql`select 1 as ok from payload.sign_ins
        where sid = ${user._sid} and user_id = ${user.id} and code_at > now() - make_interval(mins => ${FRESH_MINUTES})`,
    req,
  );
  return rows.length > 0;
}

/**
 * Sensitive changes made by a signed-in person need a code from the last few
 * minutes, so an unattended laptop or a stolen cookie is not enough. Our own
 * server code (no user on the request) passes.
 */
export async function requireFreshCode(req: PayloadRequest): Promise<void> {
  const user = req.user as SessionUser | null;
  if (!user || user.collection !== "users") return;
  if (!(await hasFreshCode(req.payload, user, req))) throw new APIError(FRESH_CODE_MESSAGE, 403, null, true);
}

/**
 * Did THIS session give a code, and is it within its hours? payload-totp's
 * own cookie names only the person, so an old one would also open a later
 * session; this ties the code to the session it was typed in. A session past
 * MAX_SESSION_HOURS is closed here, on its next request.
 */
export async function codeGivenHere(payload: Payload, user: SessionUser | null | undefined): Promise<boolean> {
  if (!user?._sid) return false;
  const [row] = await query(
    payload,
    sql`select created_at < now() - make_interval(hours => ${MAX_SESSION_HOURS}) as old
        from payload.sign_ins where sid = ${user._sid} and user_id = ${user.id}`,
  );
  if (!row) return false;
  if (row.old !== true) return true;
  await lockingUser(payload, user.id, (req) => query(payload, sql`delete from payload.users_sessions where id = ${user._sid} and _parent_id = ${user.id}`, req));
  return false;
}

/** Holds the person's row until the caller's transaction ends (not blocking rows that only point at it). */
export const lockUser = (req: PayloadRequest, userId: number) =>
  query(req.payload, sql`select id from payload.users where id = ${userId} for no key update`, req);

/**
 * Payload renews a session by reading the whole staff record and writing it
 * all back. Taking the same lock (see beforeOperation in Users) means a
 * renewal can never bring back a session, or a secret, removed meanwhile.
 */
export async function lockingUser<T>(payload: Payload, userId: number, run: (req: PayloadRequest) => Promise<T>): Promise<T> {
  const transactionID = await payload.db.beginTransaction();
  if (!transactionID) throw new Error("no transaction");
  const req = { payload, transactionID } as unknown as PayloadRequest;
  try {
    await lockUser(req, userId);
    const out = await run(req);
    await payload.db.commitTransaction(transactionID);
    return out;
  } catch (err) {
    await payload.db.rollbackTransaction(transactionID);
    throw err;
  }
}

/** Still open? Asked under the lock, just before a renewal. */
export async function sessionOpen(req: PayloadRequest, user: SessionUser): Promise<boolean> {
  return (await query(req.payload, sql`select 1 as ok from payload.users_sessions where id = ${user._sid ?? ""} and _parent_id = ${user.id}`, req)).length > 0;
}

type Notice = "new-device" | "backup-code" | "code-set" | "code-removed" | "passkey-added" | "passkey-removed" | "guessing" | "password-known";
const NOTICE: Record<Notice, { subject: string; line: string }> = {
  "new-device": { subject: "Una entrada nueva en maisha matcha", line: "Alguien ha entrado en la administración con tu cuenta desde un dispositivo que no conocíamos." },
  "backup-code": { subject: "Se ha usado un código de repuesto", line: "Alguien ha entrado en la administración con uno de tus códigos de repuesto." },
  "code-set": { subject: "Tu código de acceso está activado", line: "Se ha activado una app de autenticación para tu cuenta de administración." },
  "code-removed": { subject: "Cambio de teléfono en maisha matcha", line: "Se ha pedido cambiar el teléfono que da tu código de acceso." },
  "passkey-added": { subject: "Una llave de acceso nueva en tu cuenta", line: "Se ha añadido un aparato que puede confirmar tu entrada con la cara o la huella. Si no has sido tú, quítala en Seguridad: cambiar la contraseña no la borra." },
  "passkey-removed": { subject: "Una llave de acceso quitada de tu cuenta", line: "Un aparato ya no puede confirmar tu entrada con la cara o la huella." },
  guessing: { subject: "Alguien intenta entrar en tu cuenta", line: "Alguien ha fallado varias veces la contraseña de tu cuenta de administración. Hasta ese momento no había entrado." },
  "password-known": { subject: "Puede que alguien tenga tu contraseña", line: "Alguien ha acertado tu contraseña y ha fallado varias veces el segundo paso. Hasta ese momento no había entrado. Si no has sido tú, cambia la contraseña ahora." },
};

/** Tell the account's owner. A failed email never blocks the sign-in. */
export async function notify(user: SessionUser, kind: Notice, where: string) {
  if (!user.email) return;
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const when = new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid", dateStyle: "long", timeStyle: "short" });
  const r = await sendEmail(
    user.email,
    NOTICE[kind].subject,
    emailFrame(
      NOTICE[kind].subject,
      `<p>${NOTICE[kind].line}</p><p>${escapeHtml(where)}<br>${escapeHtml(when)}</p>
       <p>Si has sido tú, no hace falta que hagas nada. Si no, cierra las sesiones y cambia tu contraseña:</p>
       <p><a style="color:#1C1B18" href="${escapeHtml(site)}/admin/seguridad">Abrir Seguridad</a></p>`,
    ),
  );
  if (!r.sent && r.status !== "no-key") console.error(`[seguridad] notice "${kind}" not sent: ${r.status}`);
}

/**
 * A session has just proved itself with a code. Remembers the device, renews
 * the "fresh code" moment, encrypts an older plain-text secret, and tells the
 * person when the device is new. Returns the device token to keep in the
 * cookie (a new one if the browser had none).
 */
export async function recordCode(
  payload: Payload,
  user: SessionUser,
  from: { deviceToken?: string; userAgent?: string | null; place?: string | null },
  notice?: "backup-code" | "code-set",
): Promise<{ deviceToken: string; newDevice: boolean }> {
  const deviceToken = from.deviceToken && /^[\w-]{40,50}$/.test(from.deviceToken) ? from.deviceToken : newDeviceToken();
  if (!user._sid) return { deviceToken, newDevice: false };
  const hash = sha256(deviceToken);
  const label = deviceLabel(from.userAgent);
  const place = from.place?.slice(0, 80) || null;
  const known = await query(payload, sql`select 1 as ok from payload.sign_ins where user_id = ${user.id} and device_hash = ${hash} limit 1`);
  const newDevice = known.length === 0;
  await query(
    payload,
    sql`insert into payload.sign_ins (sid, user_id, device_hash, label, place, new_device, code_at)
        values (${user._sid}, ${user.id}, ${hash}, ${label}, ${place}, ${newDevice}, now())
        on conflict (sid) do update set code_at = now(), updated_at = now()`,
  );
  await query(payload, sql`delete from payload.sign_ins where user_id = ${user.id} and created_at < now() - interval '180 days'`);
  await sealStoredSecret(payload, user.id);
  // Mistyped, then right: that was the person, not an attack.
  await query(payload, sql`delete from payload.sign_in_failures where user_id = ${user.id} and sid = ${user._sid} and alert is null`);

  const where = [label, place].filter(Boolean).join(" · ");
  if (newDevice) await writeAudit({ payload }, { action: "staff.new-device", entity: "users", entityId: user.id, actorId: user.id, reason: where });
  if (notice) await notify(user, notice, where);
  else if (newDevice) await notify(user, "new-device", where);
  return { deviceToken, newDevice };
}

async function sealStoredSecret(payload: Payload, userId: number) {
  const [row] = await query(payload, sql`select totp_secret from payload.users where id = ${userId}`);
  const plain = row?.totp_secret as string | null | undefined;
  if (!plain || isSealed(plain)) return;
  await query(payload, sql`update payload.users set totp_secret = ${seal(plain)} where id = ${userId} and totp_secret = ${plain}`);
}

/* ---------- Open sessions ---------- */

export type OpenSession = { id: string; label: string | null; place: string | null; since: string; lastCode: string | null; newDevice: boolean; current: boolean };

export async function openSessions(payload: Payload, user: SessionUser): Promise<OpenSession[]> {
  const rows = await query(
    payload,
    sql`select s.id, s.created_at, i.label, i.place, i.code_at, i.new_device
        from payload.users_sessions s left join payload.sign_ins i on i.sid = s.id
        where s._parent_id = ${user.id} and s.expires_at > now()
        order by s.created_at desc`,
  );
  const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
  return rows.map((r) => ({
    id: String(r.id),
    label: (r.label as string) ?? null,
    place: (r.place as string) ?? null,
    since: iso(r.created_at) ?? "",
    lastCode: iso(r.code_at),
    newDevice: r.new_device === true,
    current: r.id === user._sid,
  }));
}

/** Close one of your own sessions, or every one except this. Returns how many. */
export async function closeSessions(payload: Payload, user: SessionUser, target: { id: string } | "others"): Promise<number> {
  const which = target === "others" ? sql`id <> ${user._sid ?? ""}` : sql`id = ${target.id}`;
  const rows = await lockingUser(payload, user.id, async (req) => {
    const closed = await query(payload, sql`delete from payload.users_sessions where _parent_id = ${user.id} and ${which} returning id`, req);
    // Its code expires too: should a sign-in at this very moment write the
    // old list back, the session is worth nothing (codeGivenHere).
    for (const { id } of closed) {
      await query(payload, sql`update payload.sign_ins set created_at = now() - make_interval(hours => ${MAX_SESSION_HOURS + 1}) where sid = ${id as string} and user_id = ${user.id}`, req);
    }
    return closed;
  });
  if (rows.length) await writeAudit({ payload }, { action: "staff.sessions-closed", entity: "users", entityId: user.id, actorId: user.id, reason: String(rows.length) });
  return rows.length;
}

/* ---------- Backup codes ---------- */

// No 0/O, 1/I/L: these are written on paper.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const normalizeBackupCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");
const hashBackupCode = (userId: number, code: string) =>
  createHmac("sha256", deriveKey(appSecret(), "backup-code")).update(`${userId}:${normalizeBackupCode(code)}`).digest("hex");

/** Ten new single-use codes; the earlier ones stop working. Shown once, stored hashed. */
export async function newBackupCodes(payload: Payload, user: SessionUser): Promise<string[]> {
  const codes = Array.from({ length: BACKUP_CODES }, () => {
    const c = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    return `${c.slice(0, 5)}-${c.slice(5)}`;
  });
  // One statement, so there is never a moment with half a set.
  const hashes = codes.map((c) => hashBackupCode(user.id, c));
  await query(
    payload,
    sql`with gone as (delete from payload.backup_codes where user_id = ${user.id})
        insert into payload.backup_codes (user_id, code_hash)
        select ${user.id}, h from unnest(string_to_array(${hashes.join(",")}, ',')) as h`,
  );
  await writeAudit({ payload }, { action: "staff.backup-codes", entity: "users", entityId: user.id, actorId: user.id });
  return codes;
}

export async function backupCodesLeft(payload: Payload, userId: number): Promise<number> {
  const [r] = await query(payload, sql`select count(*)::int as n from payload.backup_codes where user_id = ${userId} and used_at is null`);
  return Number(r?.n ?? 0);
}

/** Claims the code in one statement: two requests cannot both use it. */
export async function spendBackupCode(payload: Payload, userId: number, code: string): Promise<boolean> {
  if (normalizeBackupCode(code).length !== 10) return false;
  const rows = await query(
    payload,
    sql`update payload.backup_codes set used_at = now(), updated_at = now()
        where user_id = ${userId} and code_hash = ${hashBackupCode(userId, code)} and used_at is null returning id`,
  );
  if (rows.length) await writeAudit({ payload }, { action: "staff.backup-code-used", entity: "users", entityId: userId, actorId: userId });
  return rows.length > 0;
}

/**
 * New phone: forget the authenticator, passkeys and old backup codes, and close
 * every other session. This one goes straight to the set-up screen.
 */
export async function forgetAuthenticator(payload: Payload, user: SessionUser) {
  await closeSessions(payload, user, "others");
  await query(payload, sql`delete from payload.backup_codes where user_id = ${user.id}`);
  // Together, under the lock: a passkey being added right now cannot slip through (addPasskey).
  await lockingUser(payload, user.id, async (req) => {
    await query(payload, sql`update payload.users set totp_secret = null where id = ${user.id}`, req);
    await query(payload, sql`delete from payload.passkeys where user_id = ${user.id}`, req);
  });
  await writeAudit({ payload }, { action: "staff.code-removed", entity: "users", entityId: user.id, actorId: user.id });
  await notify(user, "code-removed", "");
}
