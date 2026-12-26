import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import type { AuthStrategy, CollectionAfterErrorHook, CollectionConfig, Config, Endpoint, Field, FieldHook, PayloadHandler, PayloadRequest } from "payload";
import { LIMITS, allowed, clientIp } from "@/lib/limits";
import { alertsSeen, failedPassword, failedSignIn } from "./alerts";
import { deviceLabel } from "./device";
import { FRESH_CODE_MESSAGE } from "./messages";
import { addPasskey, newPasskeyOptions, passkeyAnswer, passkeyQuestion, removePasskey } from "./passkeys";
import { canUseBackOffice, verifiedBackOffice } from "./roles";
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
    passkey: "No se ha podido confirmar. Prueba otra vez o usa el código.",
  },
  en: {
    used: "That code has been used. Wait for the next one.",
    wrong: "That code is not valid or has been used.",
    slow: "Too many tries. Wait a little and try again.",
    no: "That did not work.",
    passkey: "That could not be confirmed. Try again or use the code.",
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

/** City as Vercel reports it; a malformed header is only a missing place. */
function placeOf(req: PayloadRequest): string | null {
  try {
    return decodeURIComponent(req.headers.get("x-vercel-ip-city") ?? "").slice(0, 80) || null;
  } catch {
    return null;
  }
}

/** Right password, wrong second step. Counting it never breaks the answer. */
const missed = (req: PayloadRequest, user: SessionUser) =>
  failedSignIn(req.payload, user, "code", placeOf(req)).catch((err: unknown) => console.error("[seguridad] failure not counted", err));

async function remember(req: PayloadRequest, user: SessionUser, notice?: "backup-code" | "code-set") {
  const jar = await cookies();
  const { deviceToken } = await recordCode(
    req.payload,
    user,
    { deviceToken: jar.get(DEVICE_COOKIE)?.value, userAgent: req.headers.get("user-agent"), place: placeOf(req) },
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
      // Only for accounts without a code. Refused here, or it would use up the
      // tries of the person who has one.
      if (kind === "setup" && (user as { hasTotp?: boolean }).hasTotp) {
        await missed(req, user);
        return refuse(words(req).no);
      }
      // Limited before a code is marked as used, so nobody can burn the owner's.
      if (!/^\d{6}$/.test(data.token)) return refuse(words(req).wrong);
      if (!(await allowed(req.payload, LIMITS.code(user.id)))) {
        await missed(req, user);
        return refuse(words(req).slow);
      }
      // A code seen over a shoulder cannot be typed again (RFC 6238, 5.2).
      // Limits count in fixed windows; two lengths never end together within
      // weeks, so there is no moment when an old code is forgotten too soon.
      const once = [86_400, 90_000].map((windowSeconds) => ({ key: `totp-used:${user.id}:${windowSeconds}:${String(data.token)}`, limit: 1, windowSeconds }));
      if (!(await allowed(req.payload, once))) {
        if (kind === "verify") await missed(req, user);
        return refuse(words(req).used);
      }
    }
    const res = await endpoint.handler(req);
    if (user && res.ok) {
      const out = (await res.clone().json().catch(() => null)) as { ok?: boolean } | null;
      if (out?.ok === true) await remember(req, user, kind === "setup" ? "code-set" : undefined);
      else if (kind === "verify") await missed(req, user);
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
  if (!(await allowed(req.payload, LIMITS.backupCode(clientIp(req.headers), user.id)))) {
    await missed(req, user);
    return refuse(words(req).slow);
  }
  const { code } = await body(req);
  if (typeof code !== "string" || code.length > 40 || !(await spendBackupCode(req.payload, user.id, code))) {
    await missed(req, user);
    return refuse(words(req).wrong);
  }
  await setCodeCookie(req, user);
  await remember(req, user, "backup-code");
  return Response.json({ ok: true });
};

/**
 * A passkey instead of the code: the password is already given, and the
 * account has its authenticator set up (passkeys are added after that).
 */
const passkeyStep = (limit: (user: SessionUser) => Parameters<typeof allowed>[1], run: (req: PayloadRequest, user: SessionUser) => Promise<Response>): PayloadHandler => async (req) => {
  const user = staffOf(req);
  if (!user || !canUseBackOffice(req.user) || !(user as { hasTotp?: boolean }).hasTotp) return refuse(words(req).no, 401);
  if (!(await allowed(req.payload, limit(user)))) {
    await missed(req, user);
    return refuse(words(req).slow);
  }
  return run(req, user);
};

// Asking is limited per session, so nobody can use up another session's questions.
const askPasskey = passkeyStep((user) => LIMITS.passkeyAsk(user._sid ?? ""), async (req, user) => {
  const options = await passkeyQuestion(req.payload, user);
  return options ? Response.json({ ok: true, options }, { headers: { "Cache-Control": "no-store" } }) : Response.json({ ok: false });
});

const usePasskey = passkeyStep((user) => LIMITS.passkey(user.id), async (req, user) => {
  const { response } = await body(req);
  if (!(await passkeyAnswer(req.payload, user, response))) {
    await missed(req, user);
    return refuse(words(req).passkey);
  }
  await setCodeCookie(req, user);
  await remember(req, user);
  return Response.json({ ok: true });
});

/** Everything below needs the code already given in this session. */
const own = (run: (req: PayloadRequest, user: SessionUser) => Promise<Response>, fresh: boolean): PayloadHandler => async (req) => {
  const user = staffOf(req);
  if (!user || !verifiedBackOffice(req.user, "owner", "manager")) return refuse(words(req).no, 403);
  if (fresh && !(await hasFreshCode(req.payload, user))) return needCode();
  return run(req, user);
};

const endpoints: Endpoint[] = [
  { path: "/security/backup-code", method: "post", handler: useBackupCode },
  { path: "/security/passkey-options", method: "post", handler: askPasskey },
  { path: "/security/passkey", method: "post", handler: usePasskey },
  {
    path: "/security/passkey-new", method: "post",
    handler: own(async (req, user) => {
      const options = await newPasskeyOptions(req.payload, user);
      return options ? Response.json({ ok: true, options }, { headers: { "Cache-Control": "no-store" } }) : refuse(words(req).no);
    }, true),
  },
  {
    path: "/security/passkey-add", method: "post",
    handler: own(async (req, user) => {
      const { response } = await body(req);
      return (await addPasskey(req.payload, user, response, deviceLabel(req.headers.get("user-agent")))) ? Response.json({ ok: true }) : refuse(words(req).no);
    }, true),
  },
  {
    path: "/security/passkey-remove", method: "post",
    handler: own(async (req, user) => {
      const { id } = await body(req);
      return typeof id === "number" && Number.isInteger(id) && (await removePasskey(req.payload, user, id)) ? Response.json({ ok: true }) : refuse(words(req).no);
    }, true),
  },
  {
    path: "/security/alerts-seen", method: "post",
    handler: own(async (req, user) => {
      const { upTo } = await body(req);
      if (typeof upTo !== "number" || !Number.isInteger(upTo)) return refuse(words(req).no);
      await alertsSeen(req.payload, user.id, upTo);
      return Response.json({ ok: true });
    }, false),
  },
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

/**
 * A refused password (or a locked account). Known by the operation, never by
 * the address: Payload also answers at /LOGIN (review 2026-12-26).
 */
const countRefusedLogin: CollectionAfterErrorHook = async ({ error, req }) => {
  if ((error as { status?: number }).status !== 401 || !("loginEmail" in req.context)) return;
  await failedPassword(req.payload, req.context.loginEmail, placeOf(req)).catch((err: unknown) => console.error("[seguridad] failure not counted", err));
};

const staffCollection = (c: CollectionConfig): CollectionConfig => ({
  ...c,
  hooks: { ...c.hooks, afterError: [...(c.hooks?.afterError ?? []), countRefusedLogin] },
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
