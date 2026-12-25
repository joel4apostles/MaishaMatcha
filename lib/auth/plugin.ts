import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import type { AuthStrategy, CollectionConfig, Config, Endpoint, Field, FieldHook, PayloadHandler, PayloadRequest } from "payload";
import { LIMITS, allowed, clientIp } from "@/lib/limits";
import { FRESH_CODE_MESSAGE } from "./messages";
import { verifiedBackOffice } from "./roles";
import { open, seal } from "./secretBox";
import {
  closeSessions, codeGivenHere, forgetAuthenticator, hasFreshCode, newBackupCodes, recordCode, spendBackupCode, type SessionUser,
} from "./sessions";

/**
 * Our additions around payload-totp (placed right after it in
 * payload.config.ts): its two endpoints also record the session and device,
 * a code works once, secrets are encrypted at rest, and the Seguridad page
 * gets its own endpoints. The plugin itself is untouched.
 */
const DEVICE_COOKIE = "maisha-device";
const YEAR = 60 * 60 * 24 * 365;

const WORDS = {
  es: {
    used: "Ese código ya se ha usado. Espera al siguiente.",
    wrong: "Ese código no es válido o ya se ha usado.",
    slow: "Demasiados intentos. Espera un poco y vuelve a probar.",
    no: "No se ha podido.",
  },
  en: {
    used: "That code has been used. Wait for the next one.",
    wrong: "That code is not valid or has been used.",
    slow: "Too many tries. Wait a little and try again.",
    no: "That did not work.",
  },
};
const words = (req: PayloadRequest) => WORDS[req.i18n?.language === "en" ? "en" : "es"];
const refuse = (message: string, status = 200) => Response.json({ ok: false, message }, { status });
const needCode = () => Response.json({ errors: [{ message: FRESH_CODE_MESSAGE }] }, { status: 403 });

const staffOf = (req: PayloadRequest) => (req.user?.collection === "users" ? (req.user as unknown as SessionUser) : null);

async function body(req: PayloadRequest): Promise<Record<string, unknown>> {
  const data = await Promise.resolve(req.json?.()).catch(() => null);
  return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
}

async function remember(req: PayloadRequest, user: SessionUser, notice?: "backup-code" | "code-set") {
  const jar = await cookies();
  let place: string | null = null;
  try {
    place = decodeURIComponent(req.headers.get("x-vercel-ip-city") ?? "") || null;
  } catch {
    // A malformed header is only a missing place.
  }
  const { deviceToken } = await recordCode(
    req.payload,
    user,
    { deviceToken: jar.get(DEVICE_COOKIE)?.value, userAgent: req.headers.get("user-agent"), place },
    notice,
  );
  jar.set(DEVICE_COOKIE, deviceToken, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: YEAR });
}

/** Wraps the plugin's verify and set-up endpoints. */
function recorded(endpoint: Endpoint, kind: "verify" | "setup"): Endpoint {
  const handler: PayloadHandler = async (req) => {
    const data = await body(req);
    req.json = async () => data;
    const user = staffOf(req);
    if (user && typeof data.token === "string") {
      // Limited before a code is marked as used, so nobody can burn the owner's.
      if (!/^\d{6}$/.test(data.token)) return refuse(words(req).wrong);
      if (!(await allowed(req.payload, LIMITS.code(user.id)))) return refuse(words(req).slow);
      // A code seen over a shoulder cannot be typed again (RFC 6238, 5.2).
      // Limits count in fixed windows; two lengths never end together within
      // weeks, so there is no moment when an old code is forgotten too soon.
      const once = [86_400, 90_000].map((windowSeconds) => ({ key: `totp-used:${user.id}:${windowSeconds}:${String(data.token)}`, limit: 1, windowSeconds }));
      if (!(await allowed(req.payload, once))) return refuse(words(req).used);
    }
    const res = await endpoint.handler(req);
    if (user && res.ok) {
      const out = (await res.clone().json().catch(() => null)) as { ok?: boolean } | null;
      if (out?.ok === true) await remember(req, user, kind === "setup" ? "code-set" : undefined);
    }
    return res;
  };
  return { ...endpoint, handler };
}

/** The cookie payload-totp sets after a good code (same shape and key). */
async function setCodeCookie(req: PayloadRequest, user: SessionUser) {
  const auth = req.payload.collections.users.config.auth;
  const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const iat = Math.floor(Date.now() / 1000);
  const head = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ originalStrategy: "local-jwt", userId: user.id, iat, exp: iat + auth.tokenExpiration })}`;
  const token = `${head}.${createHmac("sha256", req.payload.secret).update(head).digest("base64url")}`;
  (await cookies()).set(`${req.payload.config.cookiePrefix}-totp`, token, {
    httpOnly: true, sameSite: "lax", secure: auth.cookies.secure, path: "/", maxAge: auth.tokenExpiration,
  });
}

/** Sign in with a backup code: password already given, phone not at hand. */
const useBackupCode: PayloadHandler = async (req) => {
  const user = staffOf(req);
  if (!user) return refuse(words(req).no, 401);
  if (!(await allowed(req.payload, LIMITS.backupCode(clientIp(req.headers), user.id)))) return refuse(words(req).slow);
  const { code } = await body(req);
  if (typeof code !== "string" || code.length > 40 || !(await spendBackupCode(req.payload, user.id, code))) return refuse(words(req).wrong);
  await setCodeCookie(req, user);
  await remember(req, user, "backup-code");
  return Response.json({ ok: true });
};

/** Everything below needs the code already given in this session. */
const own = (run: (req: PayloadRequest, user: SessionUser) => Promise<Response>, fresh: boolean): PayloadHandler => async (req) => {
  const user = staffOf(req);
  if (!user || !verifiedBackOffice(req.user, "owner", "manager")) return refuse(words(req).no, 403);
  if (fresh && !(await hasFreshCode(req.payload, user))) return needCode();
  return run(req, user);
};

const endpoints: Endpoint[] = [
  { path: "/security/backup-code", method: "post", handler: useBackupCode },
  // Closing sessions never waits for a code: in a scare it has to be quick.
  {
    path: "/security/close-session", method: "post",
    handler: own(async (req, user) => {
      const { id } = await body(req);
      const closed = await closeSessions(req.payload, user, typeof id === "string" ? { id } : "others");
      return Response.json({ ok: true, closed });
    }, false),
  },
  { path: "/security/new-backup-codes", method: "post", handler: own(async (req, user) => Response.json({ ok: true, codes: await newBackupCodes(req.payload, user) }, { headers: { "Cache-Control": "no-store" } }), true) },
  {
    path: "/security/change-phone", method: "post",
    handler: own(async (req, user) => {
      await forgetAuthenticator(req.payload, user);
      return Response.json({ ok: true });
    }, true),
  },
];

const sealHook: FieldHook = ({ value }) => (typeof value === "string" && value ? seal(value) : value);
const openHook: FieldHook = ({ value }) => (typeof value === "string" && value ? open(value) : value);

/**
 * payload-totp works out "has this person set a code up" on every read of a
 * staff record, with its own database query OUTSIDE the transaction that is
 * reading. Parallel sales at the counter (each a transaction that reads its
 * barista) then wait on each other for pool connections and lock up. Same
 * check, same select, run on the caller's `req` (so in its transaction).
 */
const hasTotp: FieldHook = async ({ data, req }) => {
  if (!data?.id) return false;
  try {
    const doc = await req.payload.findByID({
      collection: "users", id: data.id, req, depth: 0, overrideAccess: true, showHiddenFields: true, select: { totpSecret: true },
    });
    return Boolean((doc as { totpSecret?: string | null }).totpSecret);
  } catch {
    // Fail closed: an error must never make an enrolled account look
    // unenrolled (that would let a password alone set a new authenticator).
    return true;
  }
};

function totpField(field: Field): Field {
  if (!("name" in field)) return field;
  if (field.name === "hasTotp") return { ...field, hooks: { ...(field as { hooks?: object }).hooks, afterRead: [hasTotp] } } as Field;
  if (field.name === "totpSecret") return { ...field, hooks: { beforeChange: [sealHook], afterRead: [openHook] } } as Field;
  return field;
}

/** The code counts only in the session it was typed in; on any doubt it is owed again. */
function perSession(strategy: AuthStrategy): AuthStrategy {
  if (strategy.name !== "totp") return strategy;
  return {
    ...strategy,
    authenticate: async (args) => {
      const result = await strategy.authenticate(args);
      if (!result.user) return result;
      const ok = await codeGivenHere(args.payload, result.user as unknown as SessionUser).catch((err: unknown) => {
        console.error("[seguridad] session check failed", err);
        return false;
      });
      return ok ? result : { user: null };
    },
  };
}

const staffCollection = (c: CollectionConfig): CollectionConfig => ({
  ...c,
  fields: c.fields.map(totpField),
  auth: typeof c.auth === "object" ? { ...c.auth, strategies: c.auth.strategies?.map(perSession) } : c.auth,
});

export const securityAdditions = (config: Config): Config => ({
  ...config,
  collections: config.collections?.map((c) => (c.slug === "users" ? staffCollection(c) : c)),
  endpoints: [
    ...(config.endpoints ?? []).map((e) =>
      e.path === "/verify-totp" ? recorded(e, "verify") : e.path === "/setup-totp" ? recorded(e, "setup") : e,
    ),
    ...endpoints,
  ],
});
