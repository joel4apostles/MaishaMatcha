import { createHash, generateKeyPairSync, randomBytes, sign, type KeyObject } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { handleEndpoints, type Endpoint, type Payload } from "payload";
import { TOTP } from "otpauth";
import { query, sql } from "@/cms/db";
import { alertsSeen, failedPassword, openAlerts } from "@/lib/auth/alerts";
import { FRESH_CODE_MESSAGE } from "@/lib/auth/messages";
import { passkeysOf } from "@/lib/auth/passkeys";
import { hasFreshCode } from "@/lib/auth/sessions";
import { boot, passwordOnly, staff, type Staff } from "./harness";

/** Passkeys and the attack alert (2026-12-26), against a real database, attacker first. */
const jar = new Map<string, string>();
const headersMock = () => ({
  cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k)! } : undefined), set: (k: string, v: string) => void jar.set(k, v), delete: (k: string) => void jar.delete(k) }),
  headers: async () => new Headers(),
});
vi.mock("next/headers", () => headersMock());
vi.mock("next/headers.js", () => headersMock());

const SITE = "http://localhost:3000";
const b64 = (b: Uint8Array) => Buffer.from(b).toString("base64url");
const hash = (b: string | Uint8Array) => createHash("sha256").update(b).digest();

/** Just enough CBOR for an attestation: ints, bytes, text, maps. */
type Cbor = number | string | Uint8Array | Map<Cbor, Cbor>;
function cbor(v: Cbor): Buffer {
  const head = (major: number, n: number) => (n < 24 ? Buffer.from([(major << 5) | n]) : n < 256 ? Buffer.from([(major << 5) | 24, n]) : Buffer.from([(major << 5) | 25, n >> 8, n & 255]));
  if (typeof v === "number") return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (typeof v === "string") return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)]);
  if (v instanceof Map) return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
  return Buffer.concat([head(2, v.length), v]);
}

/** A pretend phone: keeps the private key and signs what it is asked, honestly or not. */
class Device {
  id = randomBytes(32);
  counter = 0;
  private key: KeyObject;
  private cose: Buffer;
  constructor() {
    const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
    this.key = pair.privateKey;
    const jwk = pair.publicKey.export({ format: "jwk" });
    this.cose = cbor(new Map<Cbor, Cbor>([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x!, "base64url")], [-3, Buffer.from(jwk.y!, "base64url")]]));
  }
  private client = (type: string, challenge: string, origin: string) => Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  private data(flags: number, rp: string) {
    const n = Buffer.alloc(4);
    n.writeUInt32BE(this.counter);
    return Buffer.concat([hash(rp), Buffer.from([flags]), n]);
  }
  register(challenge: string, origin = SITE) {
    const authData = Buffer.concat([this.data(0x45, "localhost"), Buffer.alloc(16), Buffer.from([0, 32]), this.id, this.cose]);
    const attestationObject = cbor(new Map<Cbor, Cbor>([["fmt", "none"], ["attStmt", new Map()], ["authData", authData]]));
    return { id: b64(this.id), rawId: b64(this.id), type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: b64(this.client("webauthn.create", challenge, origin)), attestationObject: b64(attestationObject), transports: ["internal"] } };
  }
  answer(challenge: string, { origin = SITE, rp = "localhost", flags = 0x05 } = {}) {
    this.counter += 1;
    const authenticatorData = this.data(flags, rp);
    const clientData = this.client("webauthn.get", challenge, origin);
    const signature = sign("sha256", Buffer.concat([authenticatorData, hash(clientData)]), this.key);
    return { id: b64(this.id), rawId: b64(this.id), type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: b64(clientData), authenticatorData: b64(authenticatorData), signature: b64(signature) } };
  }
}

let payload: Payload;
let owner: Staff, manager: Staff;
const call = async (path: string, user: Staff | null, body: object = {}) => {
  const e = (payload.config.endpoints as Endpoint[]).find((x) => x.path === path)!;
  const res = await e.handler({
    payload, user, headers: new Headers({ "user-agent": "Chrome/159 Macintosh", "x-real-ip": "203.0.113.9", "x-vercel-ip-city": "Murcia" }), json: async () => body, t: (k: string) => k, i18n: { language: "es", t: (k: string) => k },
  } as never);
  return { status: res.status, body: (await res.json()) as { ok?: boolean; options?: { challenge: string; allowCredentials?: { id: string }[] }; errors?: { message: string }[] } };
};
const sid = (u: Staff) => u._sid as string;
const SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
/** The real address, through Payload's own router. */
const signIn = async (email: string, password: string, path = "/api/users/login") => {
  const { default: config } = await import("@payload-config");
  return handleEndpoints({ config, request: new Request(`${SITE}${path}`, { method: "POST", headers: { "content-type": "application/json", "x-vercel-ip-city": "Murcia" }, body: JSON.stringify({ email, password }) }) });
};
const enrol = async (u: Staff, d = new Device()) => {
  const { body } = await call("/security/passkey-new", u);
  expect((await call("/security/passkey-add", u, { response: d.register(body.options!.challenge) })).body.ok).toBe(true);
  return d;
};
const question = async (u: Staff) => (await call("/security/passkey-options", u)).body.options!;
/** The same person signing in again: a new session that owes its second step. */
let n = 0;
const arriving = (u: Staff): Staff => ({ ...passwordOnly(u), _sid: `arriving-${++n}` });
const answers = async (u: Staff, response: object) => (await call("/security/passkey", u, { response })).body.ok;

beforeAll(async () => {
  payload = await boot();
  await staff(payload, "owner@test.local", "owner", "Owner");
  owner = await staff(payload, "pk-owner@test.local", "owner", "Llave");
  manager = await staff(payload, "pk-manager@test.local", "manager", "Encargo");
});
beforeEach(async () => {
  jar.clear();
  for (const t of ["passkeys", "passkey_challenges", "sign_in_failures"]) await query(payload, sql`delete from ${sql.identifier("payload")}.${sql.identifier(t)}`);
  await query(payload, sql`delete from payload.rate_limits where key like 'passkey:%' or key like 'backup:%' or key like 'code:%'`);
  await query(payload, sql`update payload.users set login_attempts = 0, lock_until = null`);
  for (const u of [owner, manager]) {
    await query(payload, sql`update payload.sign_ins set code_at = now() where sid = ${sid(u)}`);
    await query(payload, sql`update payload.users set totp_secret = ${SECRET} where id = ${u.id}`);
    await query(payload, sql`insert into payload.users_sessions (_order, _parent_id, id, created_at, expires_at) values (9, ${u.id}, ${sid(u)}, now(), now() + interval '1 hour') on conflict (id) do nothing`);
  }
});

describe("adding a passkey", () => {
  it("needs a verified session with a recent code", async () => {
    expect((await call("/security/passkey-new", null)).status).toBe(403);
    expect((await call("/security/passkey-new", passwordOnly(owner))).status).toBe(403);
    await query(payload, sql`update payload.sign_ins set code_at = now() - interval '11 minutes' where sid = ${sid(owner)}`);
    for (const path of ["/security/passkey-new", "/security/passkey-add", "/security/passkey-remove"]) {
      expect((await call(path, owner)).body.errors?.[0].message).toBe(FRESH_CODE_MESSAGE);
    }
  });
  it("refuses another website, an old question and the same device twice", async () => {
    const d = new Device();
    const first = (await call("/security/passkey-new", owner)).body.options!.challenge;
    expect((await call("/security/passkey-add", owner, { response: d.register(first, "https://maisha-matcha.example") })).body.ok).toBe(false);
    // The question was spent by the failed try.
    expect((await call("/security/passkey-add", owner, { response: d.register(first) })).body.ok).toBe(false);
    await enrol(owner, d);
    const again = (await call("/security/passkey-new", owner)).body.options!.challenge;
    expect((await call("/security/passkey-add", owner, { response: d.register(again) })).body.ok).toBe(false);
    expect(await passkeysOf(payload, owner.id)).toHaveLength(1);
  });
});

describe("signing in with a passkey", () => {
  it("does the work of the code, for that session only", async () => {
    const d = await enrol(owner);
    const u = arriving(owner);
    expect(await hasFreshCode(payload, u as never)).toBe(false);
    expect(await answers(u, d.answer((await question(u)).challenge))).toBe(true);
    expect(jar.has("payload-totp")).toBe(true);
    expect(await hasFreshCode(payload, u as never)).toBe(true);
    expect(await hasFreshCode(payload, arriving(owner) as never)).toBe(false);
  });
  it("needs the password first, and an account with its code set up", async () => {
    await enrol(owner);
    expect((await call("/security/passkey-options", null)).status).toBe(401);
    expect((await call("/security/passkey-options", passwordOnly(owner, false))).status).toBe(401);
    expect((await call("/security/passkey", { ...passwordOnly(owner), role: "barista" })).status).toBe(401);
    expect((await call("/security/passkey-options", passwordOnly(manager))).body).toEqual({ ok: false });
  });
  it("opens the real session it was used in, and not the next one", async () => {
    const d = await enrol(owner);
    const enter = async () => {
      const { token } = (await (await signIn("pk-owner@test.local", "test-password-123")).json()) as { token: string };
      const headers = new Headers({ cookie: `payload-token=${token}` });
      return { headers, user: (await payload.auth({ headers })).user as unknown as Staff & { _strategy: string } };
    };
    const first = await enter();
    expect(first.user._strategy).toBe("local-jwt");
    expect(await answers(first.user, d.answer((await question(first.user)).challenge))).toBe(true);
    expect((await payload.auth({ headers: first.headers })).user).toMatchObject({ _strategy: "totp" });
    expect((await enter()).user._strategy).toBe("local-jwt");
  });
  it("refuses every way of cheating", async () => {
    const d = await enrol(owner);
    const u = arriving(owner);
    const tries: [string, (c: string) => object][] = [
      ["a copied website", (c) => d.answer(c, { origin: "https://maishamatcha.example" })],
      ["another site's key", (c) => d.answer(c, { rp: "example.com" })],
      ["no face or finger", (c) => d.answer(c, { flags: 0x01 })],
      ["a made-up question", () => d.answer(b64(randomBytes(32)))],
      ["someone else's device", (c) => new Device().answer(c)],
      ["the right name, the wrong key", (c) => Object.assign(new Device().answer(c), { id: b64(d.id), rawId: b64(d.id) })],
      ["nonsense", () => ({ id: "x", response: { a: 1 } })],
    ];
    for (const [what, cheat] of tries) expect(await answers(u, cheat((await question(u)).challenge)), what).toBe(false);
    expect(jar.has("payload-totp")).toBe(false);
    expect(await hasFreshCode(payload, u as never)).toBe(false);
  });
  it("answers each question once, in its own session, within its minutes", async () => {
    const d = await enrol(owner);
    const u = arriving(owner);
    const good = d.answer((await question(u)).challenge);
    expect(await answers(u, good)).toBe(true);
    expect(await answers(u, good)).toBe(false);
    // Signed for one session, sent from another.
    const other = arriving(owner);
    const c = (await question(u)).challenge;
    await question(other);
    expect(await answers(other, d.answer(c))).toBe(false);
    const late = (await question(u)).challenge;
    await query(payload, sql`update payload.passkey_challenges set expires_at = now() - interval '1 second'`);
    expect(await answers(u, d.answer(late))).toBe(false);
    // Two at once: one gets in.
    const both = d.answer((await question(u)).challenge);
    expect((await Promise.all([answers(u, both), answers(u, both)])).filter(Boolean)).toHaveLength(1);
  });
  it("notices a cloned device (its counter goes backwards)", async () => {
    const d = await enrol(owner);
    const u = arriving(owner);
    d.counter = 10;
    expect(await answers(u, d.answer((await question(u)).challenge))).toBe(true);
    d.counter = 3;
    expect(await answers(u, d.answer((await question(u)).challenge))).toBe(false);
  });
  it("never opens another person's account", async () => {
    const d = await enrol(owner);
    await enrol(manager);
    const u = arriving(manager);
    expect(await answers(u, d.answer((await question(u)).challenge))).toBe(false);
  });
});

it("removes only your own, and a removed one stops working", async () => {
  const d = await enrol(owner);
  const [row] = await passkeysOf(payload, owner.id);
  expect((await call("/security/passkey-remove", manager, { id: row.id })).body.ok).toBe(false);
  const u = arriving(owner);
  const c = (await question(u)).challenge;
  expect((await call("/security/passkey-remove", owner, { id: row.id })).body.ok).toBe(true);
  expect(await answers(u, d.answer(c))).toBe(false);
});

it("changing phone removes the passkeys too", async () => {
  await enrol(manager);
  expect((await call("/security/change-phone", manager)).body.ok).toBe(true);
  expect(await passkeysOf(payload, manager.id)).toHaveLength(0);
});

it("does not add a passkey once the session or the authenticator is gone", async () => {
  const add = async () => {
    const { body } = await call("/security/passkey-new", owner);
    return async () => (await call("/security/passkey-add", owner, { response: new Device().register(body.options!.challenge) })).body.ok;
  };
  const late = await add();
  await query(payload, sql`update payload.users set totp_secret = null where id = ${owner.id}`);
  expect(await late()).toBe(false);
  await query(payload, sql`update payload.users set totp_secret = ${SECRET} where id = ${owner.id}`);
  const closed = await add();
  await query(payload, sql`delete from payload.users_sessions where id = ${sid(owner)}`);
  expect(await closed()).toBe(false);
});

it("keeps the new tables out of the API, even for the owner", async () => {
  for (const collection of ["passkeys", "passkey-challenges", "sign-in-failures"] as const) {
    await expect(payload.find({ collection, user: owner as never, overrideAccess: false })).rejects.toThrow();
  }
});

describe("the attack alert", () => {
  const kinds = async (u: Staff) => (await openAlerts(payload, u.id)).map((a) => a.kind);
  it("counts at the real address, however it is written", async () => {
    const tries: [string, string][] = [["/api/users/login", "pk-owner@test.local"], ["/api/users/LOGIN", "pk-owner@test.local"], ["/api/users/login/", "PK-Owner@test.local"], ["/api/users/Login", `pk-owner@test.local${" ".repeat(300)}`]];
    for (const [path, email] of tries) expect((await signIn(email, "wrong-password-1", path)).status, path).toBe(401);
    expect(await query(payload, sql`select 1 as ok from payload.sign_in_failures where place = 'Murcia'`)).toHaveLength(4);
    expect((await signIn("pk-owner@test.local", "test-password-123")).status).toBe(200);
    expect(await query(payload, sql`select 1 as ok from payload.sign_in_failures`)).toHaveLength(4);
    // Locked out by then or not, the fifth raises it.
    await signIn("pk-owner@test.local", "wrong-password-1");
    expect(await kinds(owner)).toEqual(["password"]);
  });
  it("notices slow guessing too", async () => {
    for (let i = 0; i < 10; i++) {
      expect(await kinds(owner)).toEqual([]);
      await query(payload, sql`update payload.sign_in_failures set created_at = created_at - interval '2 hours'`);
      await failedPassword(payload, "pk-owner@test.local", null);
    }
    expect(await kinds(owner)).toEqual(["password"]);
  });
  it("counts wrong and repeated codes, failed passkeys, and tries to set up again", async () => {
    await call("/verify-totp", arriving(owner), { token: "000000" });
    await call("/setup-totp", arriving(owner), { token: "123456" });
    expect(await kinds(owner)).toEqual([]);
    await enrol(owner);
    const u = arriving(owner);
    await answers(u, new Device().answer((await question(u)).challenge));
    expect(await kinds(owner)).toEqual(["code"]);
    // None of that used up the owner's own tries.
    for (let i = 0; i < 25; i++) await call("/setup-totp", arriving(owner), { token: String(200000 + i) });
    expect((await call("/verify-totp", arriving(owner), { token: new TOTP({ secret: SECRET }).generate() })).body.ok).toBe(true);
    // And a day already told keeps no more rows.
    const rows = (await query(payload, sql`select 1 as ok from payload.sign_in_failures`)).length;
    await call("/verify-totp", arriving(owner), { token: "111111" });
    expect(await query(payload, sql`select 1 as ok from payload.sign_in_failures`)).toHaveLength(rows);
  });
  it("comes on the fifth wrong password in an hour, once a day", async () => {
    for (let i = 0; i < 4; i++) await failedPassword(payload, " PK-Owner@test.local ", "Murcia");
    expect(await kinds(owner)).toEqual([]);
    for (let i = 0; i < 8; i++) await failedPassword(payload, "pk-owner@test.local", "Murcia");
    expect(await kinds(owner)).toEqual(["password"]);
    expect(await kinds(manager)).toEqual([]);
  });
  it("comes once even when the tries arrive together", async () => {
    await Promise.all(Array.from({ length: 12 }, () => failedPassword(payload, "pk-owner@test.local", null)));
    expect(await kinds(owner)).toEqual(["password"]);
  });
  it("ignores unknown addresses, rubbish and old tries", async () => {
    for (const email of ["nobody@test.local", "", null, { a: 1 }, "x".repeat(300)]) await failedPassword(payload, email, null);
    expect(await query(payload, sql`select 1 as ok from payload.sign_in_failures`)).toHaveLength(0);
    for (let i = 0; i < 4; i++) await failedPassword(payload, "pk-owner@test.local", null);
    await query(payload, sql`update payload.sign_in_failures set created_at = now() - interval '2 hours'`);
    await failedPassword(payload, "pk-owner@test.local", null);
    expect(await kinds(owner)).toEqual([]);
  });
  it("says so when someone has the password and fails the second step, across sign-ins", async () => {
    for (let i = 0; i < 3; i++) await call("/security/backup-code", arriving(owner), { code: "AAAAA-AAAAA" });
    expect(await kinds(owner)).toEqual(["code"]);
    // Seen: gone from Hoy, but a later one would stay.
    const [a] = await openAlerts(payload, owner.id);
    await alertsSeen(payload, manager.id, a.id);
    await alertsSeen(payload, owner.id, a.id - 1);
    expect(await kinds(owner)).toEqual(["code"]);
    expect((await call("/security/alerts-seen", owner, { upTo: a.id })).body.ok).toBe(true);
    expect(await kinds(owner)).toEqual([]);
  });
  it("forgives whoever mistypes and then gets in", async () => {
    const d = await enrol(owner);
    for (let i = 0; i < 3; i++) {
      const u = arriving(owner);
      await call("/security/backup-code", u, { code: "AAAAA-AAAAA" });
      await call("/security/backup-code", u, { code: "BBBBB-BBBBB" });
      expect(await answers(u, d.answer((await question(u)).challenge))).toBe(true);
    }
    expect(await kinds(owner)).toEqual([]);
  });
});
