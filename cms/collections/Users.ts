import { APIError, type CollectionConfig } from "payload";
import { hasRole, canUseBackOffice } from "@/lib/auth/roles";
import { hashPin, pinProblem } from "@/lib/pos/pin";
import { hiddenField, nobody, owner, ownerField } from "../access";
import { changed, writeAudit } from "../audit";
import { integerCents } from "../validators";
import { resetEmailHTML } from "@/lib/invite";
import { LIMITS, allowed, clientIp } from "@/lib/limits";
import { lockUser, requireFreshCode, sessionOpen } from "@/lib/auth/sessions";

/** Payload's own minimum is 3. */
const MIN_PASSWORD = 12;

/**
 * Staff accounts (never customers). Owner creates, edits and deactivates
 * staff; accounts are never deleted, so history keeps its authors.
 * Baristas cannot open /admin: they sign in on the counter tablet with a PIN.
 */
export const Users: CollectionConfig = {
  slug: "users",
  disableBulkEdit: true, // One at a time: a bulk edit would skip lockUser below.
  labels: { singular: { es: "Persona del equipo", en: "Team member" }, plural: { es: "Equipo", en: "Team" } },
  auth: {
    // Two hours without activity and the admin signs out. It renews itself while
    // in use, up to MAX_SESSION_HOURS (below). The counter has its own session.
    tokenExpiration: 60 * 60 * 2,
    // Never sent over plain http in production (review 2026-11-09).
    cookies: { secure: process.env.NODE_ENV === "production" },
    // The reset email in our words and frame (no expiration here: an
    // invitation passes its own 7 days, a reset keeps Payload's hour).
    forgotPassword: {
      generateEmailSubject: () => "Una contraseña nueva para maisha matcha",
      generateEmailHTML: (args) => resetEmailHTML({ token: args?.token, user: args?.user as { name?: string } }),
    },
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
  },
  admin: {
    useAsTitle: "name",
    defaultColumns: ["name", "email", "role", "active"],
    components: { beforeListTable: ["/cms/components/InviteLink#InviteLink"] },
  },
  access: {
    admin: ({ req }) => canUseBackOffice(req.user),
    create: owner,
    // Lifting a password or code lockout is the owner's call.
    unlock: owner,
    read: ({ req }) => {
      if (hasRole(req.user, "owner", "manager")) return true;
      if (req.user?.collection === "users") return { id: { equals: req.user.id } };
      return false;
    },
    update: ({ req }) => {
      if (hasRole(req.user, "owner")) return true;
      if (hasRole(req.user, "manager", "barista")) return { id: { equals: req.user!.id } };
      return false;
    },
    delete: nobody,
  },
  fields: [
    { name: "name", type: "text", required: true, label: { es: "Nombre", en: "Name" } },
    {
      name: "role",
      type: "select",
      required: true,
      defaultValue: "barista",
      label: { es: "Rol", en: "Role" },
      access: { create: ownerField, update: ownerField },
      options: [
        { label: { es: "Propietario", en: "Owner" }, value: "owner" },
        { label: { es: "Encargado", en: "Manager" }, value: "manager" },
        { label: "Barista", value: "barista" },
      ],
    },
    {
      name: "active",
      type: "checkbox",
      defaultValue: true,
      label: { es: "Activo", en: "Active" },
      access: { create: ownerField, update: ownerField },
      admin: { description: { es: "Desactiva en lugar de borrar: el historial conserva su nombre.", en: "Deactivate instead of deleting: the history keeps their name." } },
    },
    {
      name: "refundLimitCents",
      type: "number",
      defaultValue: 0,
      min: 0,
      validate: integerCents,
      label: { es: "Límite de devolución (céntimos)", en: "Refund limit (cents)" },
      access: { create: ownerField, update: ownerField },
      admin: {
        description: { es: "Devoluciones por encima de esta cantidad necesitan a un encargado.", en: "Refunds above this amount need a manager." },
      },
    },
    {
      name: "pin",
      type: "text",
      virtual: true,
      label: { es: "Nuevo PIN de barra", en: "New bar PIN" },
      access: { read: hiddenField },
      admin: {
        description: { es: "De 4 a 6 cifras. Se guarda cifrado; nadie puede leerlo después.", en: "4 to 6 digits. Stored encrypted; nobody can read it afterwards." },
      },
      validate: (value: string | null | undefined) =>
        !value ? true : (pinProblem(value) ?? true),
    },
    { name: "pinHash", type: "text", hidden: true, access: { read: hiddenField, update: hiddenField, create: hiddenField } },
    { name: "pinFailedCount", type: "number", hidden: true, defaultValue: 0, access: { read: hiddenField, update: hiddenField, create: hiddenField } },
    { name: "pinLockedUntil", type: "date", hidden: true, access: { read: hiddenField, update: hiddenField, create: hiddenField } },
  ],
  hooks: {
    // "Forgot password" sends an email from the shared daily quota and a
    // login lock-out can be triggered by anyone: throttle both per IP and
    // per address (in-memory per instance; review 2026-11-09).
    beforeOperation: [
      // Passwords: twelve characters at least, and changing one (or adding a
      // person) needs a recent code. A closed session is not renewed.
      async ({ operation, args, req }) => {
        const password = (args as { data?: { password?: unknown } }).data?.password;
        const setsPassword = typeof password === "string" && password.length > 0 && operation !== "login";
        if (setsPassword && password.length < MIN_PASSWORD) {
          throw new APIError(`La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`, 400, null, true);
        }
        if (operation === "create" || (setsPassword && operation === "update")) await requireFreshCode(req);
        // One at a time per person: see lockingUser in lib/auth/sessions.ts.
        if (operation === "refresh" && req.user) {
          await lockUser(req, req.user.id as number);
          if (!(await sessionOpen(req, req.user as never))) throw new APIError("La sesión ha terminado. Vuelve a entrar.", 401, null, true);
        }
        const id = Number((args as { id?: unknown }).id);
        if (operation === "update" && Number.isInteger(id)) await lockUser(req, id);
        return args;
      },
      async ({ operation, args, req }) => {
        if (operation !== "forgotPassword" && operation !== "login") return args;
        // For the attack alert, should this end in a refusal (lib/auth/plugin.ts).
        if (operation === "login") req.context.loginEmail = (args as { data?: { email?: unknown } }).data?.email;
        const ip = clientIp(req.headers);
        // Our own server code (invitations, tests) has no client address.
        if (!ip) return args;
        const email = String((args as { data?: { email?: string } }).data?.email ?? "");
        const rules = operation === "forgotPassword" ? LIMITS.forgotPassword(ip, email) : LIMITS.login(ip, email);
        if (!(await allowed(req.payload, rules))) {
          throw new APIError("Demasiados intentos. Espera un poco y vuelve a probar.", 429, null, true);
        }
        return args;
      },
    ],
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        // Nobody can demote or deactivate themselves (no owner lock-out).
        if (operation === "update" && originalDoc && req.user?.id === originalDoc.id) {
          const demoting = data.role !== undefined && data.role !== originalDoc.role;
          const deactivating = data.active === false && originalDoc.active !== false;
          if (demoting || deactivating) {
            throw new APIError(
              "No puedes cambiar tu propio rol ni desactivarte. Pide a otro propietario que lo haga.",
              400,
              null,
              true,
            );
          }
        }
        // Permissions, sign-in email, PIN: only with a recent code.
        if (operation === "update" && originalDoc) {
          const sensitive = ["role", "active", "email", "refundLimitCents"].some((k) => data[k] !== undefined && data[k] !== originalDoc[k]);
          if (sensitive || (typeof data.pin === "string" && data.pin)) await requireFreshCode(req);
        }
        // The very first account (create-first-user) is the owner.
        if (operation === "create") {
          const { totalDocs } = await req.payload.count({
            collection: "users",
            overrideAccess: true,
            req,
          });
          if (totalDocs === 0) {
            // In production nobody but the named owner can claim the empty
            // database through /admin/create-first-user.
            const allowed = process.env.FIRST_OWNER_EMAIL?.trim().toLowerCase();
            if ((process.env.VERCEL || process.env.NODE_ENV === "production") && (!allowed || String(data.email ?? "").toLowerCase() !== allowed)) {
              throw new APIError(
                "La primera cuenta solo puede crearla el propietario indicado en FIRST_OWNER_EMAIL.",
                403,
                null,
                true,
              );
            }
            data.role = "owner";
            data.active = true;
          }
        }
        if (typeof data.pin === "string" && data.pin.length > 0) {
          data.pinHash = await hashPin(data.pin);
          data.pinFailedCount = 0;
          data.pinLockedUntil = null;
          // Per document: req.context is shared by every doc in a bulk update.
          const ids = (req.context.pinChangedIds as Set<unknown> | undefined) ?? new Set();
          ids.add(originalDoc?.id);
          req.context.pinChangedIds = ids;
        }
        delete data.pin;
        return data;
      },
    ],
    beforeLogin: [
      ({ user }) => {
        if (user.active === false) {
          throw new APIError("Esta cuenta está desactivada.", 403, null, true);
        }
        // Password login (admin + REST API) is for owner and manager only.
        // Baristas sign in with their PIN on a registered counter tablet.
        if (!canUseBackOffice(user)) {
          throw new APIError("Los baristas entran con su PIN en la tablet de la barra.", 403, null, true);
        }
        return user;
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation !== "update") return doc;
        const diff = changed(previousDoc, doc, ["role", "active", "refundLimitCents"]);
        if (diff?.after.role !== undefined) {
          await writeAudit(req, { action: "staff.role", entity: "users", entityId: doc.id, ...pick(diff, "role") });
        }
        if (diff?.after.active !== undefined) {
          await writeAudit(req, { action: "staff.active", entity: "users", entityId: doc.id, ...pick(diff, "active") });
        }
        if (diff?.after.refundLimitCents !== undefined) {
          await writeAudit(req, { action: "staff.refund-limit", entity: "users", entityId: doc.id, ...pick(diff, "refundLimitCents") });
        }
        if ((req.context.pinChangedIds as Set<unknown> | undefined)?.has(doc.id)) {
          await writeAudit(req, { action: "staff.pin", entity: "users", entityId: doc.id });
        }
        return doc;
      },
    ],
  },
};

function pick(
  diff: { before: Record<string, unknown>; after: Record<string, unknown> },
  key: string,
) {
  return { before: { [key]: diff.before[key] }, after: { [key]: diff.after[key] } };
}
