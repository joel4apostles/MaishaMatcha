import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Endpoint, Payload } from "payload";
import { TOTP } from "otpauth";
import { query, sql } from "@/cms/db";
import { FRESH_CODE_MESSAGE } from "@/lib/auth/messages";
import { backupCodesLeft, closeSessions, codeGivenHere, hasFreshCode, newBackupCodes, openSessions, recordCode, spendBackupCode } from "@/lib/auth/sessions";
import { isSealed } from "@/lib/auth/secretBox";
import { asUser, boot, passwordOnly, staff, type Staff } from "./harness";

/** The six additions of 2026-12-25, against a real database, attacker first. */
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k)! } : undefined), set: (k: string, v: string) => void jar.set(k, v), delete: (k: string) => void jar.delete(k) }),
  headers: async () => new Headers(),
}));
vi.mock("next/headers.js", () => ({
  cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k)! } : undefined), set: (k: string, v: string) => void jar.set(k, v), delete: (k: string) => void jar.delete(k) }),
  headers: async () => new Headers(),
}));

const SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
let payload: Payload;
let owner: Staff, manager: Staff;
const sid = (u: Staff) => u._sid as string;
const stale = (u: Staff) => query(payload, sql`update payload.sign_ins set code_at = now() - interval '11 minutes' where sid = ${sid(u)}`);
const fresh = (u: Staff) => query(payload, sql`update payload.sign_ins set code_at = now() where sid = ${sid(u)}`);
const secretOf = async (u: Staff) => (await query(payload, sql`select totp_secret from payload.users where id = ${u.id}`))[0].totp_secret as string | null;
const call = async (path: string, user: Staff | null, body: object = {}) => {
  const e = (payload.config.endpoints as Endpoint[]).find((x) => x.path === path)!;
  const res = await e.handler({
    payload, user, headers: new Headers({ "user-agent": "Chrome/159 Macintosh", "x-real-ip": "203.0.113.9" }), json: async () => body, t: (k: string) => k, i18n: { language: "es", t: (k: string) => k },
  } as never);
  return { status: res.status, body: (await res.json()) as { ok?: boolean; message?: string; codes?: string[]; errors?: { message: string }[] } };
};

beforeAll(async () => {
  payload = await boot();
  await staff(payload, "owner@test.local", "owner", "Owner");
  owner = await staff(payload, "sec-owner@test.local", "owner", "Seguridad");
  manager = await staff(payload, "sec-manager@test.local", "manager", "Encargo");
});
beforeEach(async () => {
  jar.clear();
  await query(payload, sql`delete from payload.rate_limits where key like 'backup:%' or key like 'totp-used:%'`);
  await fresh(owner);
});

describe("sensitive changes need a recent code", () => {
  const edit = (u: Staff, data: object) => payload.update({ collection: "users", id: manager.id, data: data as never, ...asUser(u) });
  it("stops an unattended session from touching permissions, emails, PINs and passwords", async () => {
    await stale(owner);
    for (const data of [{ role: "owner" }, { active: false }, { email: "thief@test.local" }, { refundLimitCents: 99999 }, { pin: "4815" }, { password: "a-long-new-password" }]) {
      await expect(edit(owner, data)).rejects.toThrow(FRESH_CODE_MESSAGE);
    }
    await expect(payload.create({ collection: "users", data: { email: "added@test.local", name: "X", role: "owner", password: "a-long-new-password" } as never, ...asUser(owner) })).rejects.toThrow(FRESH_CODE_MESSAGE);
    // Ordinary edits do not nag.
    await expect(edit(owner, { name: "Encargo" })).resolves.toBeTruthy();
    await fresh(owner);
    await expect(edit(owner, { refundLimitCents: 700 })).resolves.toMatchObject({ refundLimitCents: 700 });
  });
  it("stops deleting a member, and records who did it", async () => {
    const m = await payload.create({ collection: "members", overrideAccess: true, data: { name: "Ana", email: `sec-${Date.now()}@example.com` } as never });
    await stale(owner);
    await expect(payload.delete({ collection: "members", id: m.id, ...asUser(owner) })).rejects.toThrow(FRESH_CODE_MESSAGE);
    await fresh(owner);
    await payload.delete({ collection: "members", id: m.id, ...asUser(owner) });
    const log = await payload.find({ collection: "audit-log", overrideAccess: true, where: { and: [{ action: { equals: "member.delete" } }, { entityId: { equals: String(m.id) } }] } });
    expect(log.totalDocs).toBe(1);
  });
  it("counts only this session's code, not another one's", async () => {
    expect(await hasFreshCode(payload, owner as never)).toBe(true);
    expect(await hasFreshCode(payload, { ...owner, _sid: "someone-elses" } as never)).toBe(false);
    expect(await hasFreshCode(payload, { ...manager, _sid: sid(owner) } as never)).toBe(false);
    expect(await hasFreshCode(payload, { ...owner, _sid: undefined } as never)).toBe(false);
  });
});

it("refuses short passwords for staff", async () => {
  await expect(payload.update({ collection: "users", id: manager.id, overrideAccess: true, data: { password: "corta" } as never })).rejects.toThrow(/12/);
});

const addSession = (u: Staff, id: string) => query(payload, sql`insert into payload.users_sessions (_order, _parent_id, id, created_at, expires_at) values (9, ${u.id}, ${id}, now(), now() + interval '1 hour')`);

it("ends a session after twelve hours, however active, and closes it", async () => {
  await recordCode(payload, { ...owner, _sid: "long-day" } as never, {});
  await addSession(owner, "long-day");
  const long = { ...owner, _sid: "long-day" } as never;
  expect(await codeGivenHere(payload, long)).toBe(true);
  await query(payload, sql`update payload.sign_ins set created_at = now() - interval '13 hours' where sid = 'long-day'`);
  expect(await codeGivenHere(payload, long)).toBe(false);
  expect(await query(payload, sql`select 1 as ok from payload.users_sessions where id = 'long-day'`)).toHaveLength(0);
});

describe("a code opens only the session it was typed in", () => {
  const PASSWORD = "a-real-long-password";
  const enter = async () => {
    const { token } = await payload.login({ collection: "users", data: { email: "sec-login@test.local", password: PASSWORD } });
    const headers = new Headers({ cookie: `payload-token=${token}` });
    const { user } = await payload.auth({ headers });
    return { headers, user: user as unknown as Staff & { _strategy: string } };
  };
  it("so an old code cookie does not vouch for a new sign-in with a stolen password", async () => {
    const u = await staff(payload, "sec-login@test.local", "manager", "Entrada");
    await payload.update({ collection: "users", id: u.id, overrideAccess: true, data: { password: PASSWORD, totpSecret: SECRET } as never });
    const first = await enter();
    expect(first.user._strategy).toBe("local-jwt");
    expect((await call("/verify-totp", first.user, { token: new TOTP({ secret: SECRET }).generate() })).body.ok).toBe(true);
    expect((await payload.auth({ headers: first.headers })).user).toMatchObject({ _strategy: "totp" });
    // Same browser, cookie kept, new session: the code is owed again.
    const second = await enter();
    expect(second.user._sid).not.toBe(first.user._sid);
    expect(second.user._strategy).toBe("local-jwt");
    // Closed is closed, even while renewals are racing.
    const { refreshOperation } = await import("payload");
    const renew = async () => {
      const { createLocalReq } = await import("payload");
      const req = await createLocalReq({ user: first.user as never }, payload);
      Object.assign(req, { url: "http://localhost/api/users/refresh-token" });
      return refreshOperation({ collection: payload.collections.users, req } as never);
    };
    await expect(renew()).resolves.toBeTruthy();
    const race = [renew(), renew(), closeSessions(payload, second.user as never, "others"), renew(), renew()];
    await Promise.allSettled(race);
    expect((await openSessions(payload, second.user as never)).map((s) => s.id)).toEqual([second.user._sid]);
    await expect(renew()).rejects.toThrow(/terminado/);
    expect((await payload.auth({ headers: first.headers })).user).toBeNull();
    // Even written back by a sign-in racing with the close, it is worthless.
    await addSession(first.user, sid(first.user));
    expect((await payload.auth({ headers: first.headers })).user).not.toMatchObject({ _strategy: "totp" });
    await expect(payload.update({ collection: "users", where: { id: { equals: first.user.id } }, data: { name: "X" }, ...asUser(owner) })).rejects.toThrow(/bulk edit/);
  });
});

it("stops someone burning through codes, and refuses what is not a code", async () => {
  const user = { ...passwordOnly(manager), _sid: "burner" };
  expect((await call("/verify-totp", user, { token: "x".repeat(500) })).body.ok).toBe(false);
  for (let i = 0; i < 20; i++) await query(payload, sql`select payload.rate_limit_hit(${`code:user:${manager.id}`}, 900, 20)`);
  expect((await call("/verify-totp", user, { token: "123456" })).body.message).toMatch(/Demasiados/);
  expect(await query(payload, sql`select 1 as ok from payload.rate_limits where key like ${`totp-used:${manager.id}:%`}`)).toHaveLength(0);
});

it("sending a letter to every member needs a recent code", async () => {
  const c = await payload.create({ collection: "campaigns", overrideAccess: true, data: { subject: "x", title: "x", body: "x", audience: "all", locale: "es", status: "draft" } });
  await stale(owner);
  await expect(payload.update({ collection: "campaigns", id: c.id, data: { status: "approved" }, ...asUser(owner) })).rejects.toThrow(FRESH_CODE_MESSAGE);
});

describe("codes and secrets", () => {
  it("stores a new secret encrypted, and an older plain one is encrypted at the next code", async () => {
    await payload.update({ collection: "users", id: owner.id, overrideAccess: true, data: { totpSecret: SECRET } as never });
    expect(isSealed((await secretOf(owner))!)).toBe(true);
    await query(payload, sql`update payload.users set totp_secret = ${SECRET} where id = ${owner.id}`);
    const token = new TOTP({ secret: SECRET }).generate();
    const user = { ...passwordOnly(owner), _sid: "sec-session-1" };
    expect((await call("/verify-totp", user, { token })).body.ok).toBe(true);
    expect(isSealed((await secretOf(owner))!)).toBe(true);
    expect(jar.has("payload-totp") && jar.has("maisha-device")).toBe(true);
    // The same code, seen over a shoulder, does not work a second time.
    expect((await call("/verify-totp", user, { token })).body.ok).toBe(false);
    // An ordinary save keeps the secret readable.
    await payload.update({ collection: "users", id: owner.id, overrideAccess: true, data: { name: "Seguridad" } });
    const back = (await payload.findByID({ collection: "users", id: owner.id, overrideAccess: true, showHiddenFields: true })) as unknown as { totpSecret: string };
    expect(back.totpSecret).toBe(SECRET);
  });
  it("never sends the secret out through the API", async () => {
    const seen = await payload.findByID({ collection: "users", id: owner.id, ...asUser(owner) });
    expect(JSON.stringify(seen)).not.toMatch(/totpSecret|enc:v1|JBSWY3/);
  });
});

describe("devices", () => {
  it("tells you once about a device, then knows it", async () => {
    const first = await recordCode(payload, { ...owner, _sid: "dev-1" } as never, { userAgent: "Firefox/140 Windows", place: "Murcia" });
    expect(first.newDevice).toBe(true);
    const again = await recordCode(payload, { ...owner, _sid: "dev-2" } as never, { deviceToken: first.deviceToken, userAgent: "Firefox/140 Windows" });
    expect(again).toEqual({ deviceToken: first.deviceToken, newDevice: false });
    // Another person's cookie does not make their device known to this account.
    expect((await recordCode(payload, { ...manager, _sid: "dev-3" } as never, { deviceToken: first.deviceToken })).newDevice).toBe(true);
    const log = await payload.find({ collection: "audit-log", overrideAccess: true, where: { and: [{ action: { equals: "staff.new-device" } }, { reason: { equals: "Firefox · Windows · Murcia" } }] } });
    expect(log.totalDocs).toBe(1);
  });
});

describe("open sessions", () => {
  const add = (u: Staff, id: string) => query(payload, sql`insert into payload.users_sessions (_order, _parent_id, id, created_at, expires_at) values (1, ${u.id}, ${id}, now(), now() + interval '1 hour')`);
  it("lists and closes your own, never someone else's", async () => {
    await query(payload, sql`delete from payload.users_sessions where _parent_id in (${owner.id}, ${manager.id})`);
    await add(owner, sid(owner));
    await add(owner, "own-other");
    await add(manager, "managers");
    expect((await openSessions(payload, owner as never)).map((s) => [s.id, s.current]).sort()).toEqual([["own-other", false], [sid(owner), true]].sort());
    expect(await closeSessions(payload, owner as never, { id: "managers" })).toBe(0);
    expect((await call("/security/close-session", owner, {})).body.ok).toBe(true);
    expect((await openSessions(payload, owner as never)).map((s) => s.id)).toEqual([sid(owner)]);
    expect(await openSessions(payload, manager as never)).toHaveLength(1);
  });
  it("the endpoints refuse strangers and sessions that still owe the code", async () => {
    for (const path of ["/security/close-session", "/security/new-backup-codes", "/security/change-phone"]) {
      expect((await call(path, null)).status).toBe(403);
      expect((await call(path, passwordOnly(owner))).status).toBe(403);
    }
    await stale(owner);
    expect((await call("/security/new-backup-codes", owner)).body.errors?.[0].message).toBe(FRESH_CODE_MESSAGE);
    expect((await call("/security/change-phone", owner)).body.errors?.[0].message).toBe(FRESH_CODE_MESSAGE);
  });
});

describe("backup codes", () => {
  it("are stored hashed, work once each even at the same instant, and only for their owner", async () => {
    const codes = await newBackupCodes(payload, owner as never);
    expect(new Set(codes).size).toBe(10);
    const stored = JSON.stringify(await query(payload, sql`select * from payload.backup_codes where user_id = ${owner.id}`));
    for (const c of codes) expect(stored).not.toContain(c.replace("-", ""));
    expect(await spendBackupCode(payload, manager.id, codes[0])).toBe(false);
    const race = await Promise.all([1, 2, 3, 4].map(() => spendBackupCode(payload, owner.id, codes[0])));
    expect(race.filter(Boolean)).toHaveLength(1);
    expect(await spendBackupCode(payload, owner.id, codes[1].toLowerCase().replace("-", " "))).toBe(true);
    expect(await backupCodesLeft(payload, owner.id)).toBe(8);
    await newBackupCodes(payload, owner as never);
    expect(await spendBackupCode(payload, owner.id, codes[2])).toBe(false);
  });
  it("sign you in without the phone, after the password, with limited tries", async () => {
    const [code] = await newBackupCodes(payload, owner as never);
    expect((await call("/security/backup-code", null, { code })).status).toBe(401);
    const user = { ...passwordOnly(owner), _sid: "backup-session" };
    expect((await call("/security/backup-code", user, { code })).body.ok).toBe(true);
    // The cookie is one payload-totp itself accepts: same key, shape and person.
    const { createHmac } = await import("node:crypto");
    const [h, b, sig] = jar.get("payload-totp")!.split(".");
    expect(createHmac("sha256", payload.secret).update(`${h}.${b}`).digest("base64url")).toBe(sig);
    expect(JSON.parse(Buffer.from(b, "base64url").toString())).toMatchObject({ originalStrategy: "local-jwt", userId: owner.id });
    const tries = [];
    for (let i = 0; i < 11; i++) tries.push((await call("/security/backup-code", user, { code: "AAAAA-AAAAA" })).body.message);
    expect(tries.at(-1)).toMatch(/Demasiados/);
  });
});

it("changing phone forgets the secret, the codes and the other sessions", async () => {
  await query(payload, sql`insert into payload.users_sessions (_order, _parent_id, id, created_at, expires_at) values (3, ${owner.id}, 'old-laptop', now(), now() + interval '1 hour')`);
  await newBackupCodes(payload, owner as never);
  expect((await call("/security/change-phone", owner)).body.ok).toBe(true);
  expect(await secretOf(owner)).toBeNull();
  expect(await backupCodesLeft(payload, owner.id)).toBe(0);
  expect((await openSessions(payload, owner as never)).map((s) => s.id)).not.toContain("old-laptop");
});

it("nobody can read the new tables through the API", async () => {
  for (const collection of ["sign-ins", "backup-codes"] as const) {
    await expect(payload.find({ collection, ...asUser(owner) })).rejects.toThrow();
  }
});
