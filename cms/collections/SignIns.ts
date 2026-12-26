import type { CollectionConfig } from "payload";
import { nobody } from "../access";

/**
 * Back-office sessions as their owner sees them in Seguridad: device, place
 * (city only) and the last time a code was given. Written by
 * lib/auth/sessions.ts with SQL; nobody reaches it through the API.
 */
export const SignIns: CollectionConfig = {
  slug: "sign-ins",
  admin: { hidden: true },
  lockDocuments: false,
  access: { read: nobody, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: "sid", type: "text", required: true, unique: true },
    { name: "user", type: "relationship", relationTo: "users", required: true },
    { name: "deviceHash", type: "text", required: true, index: true },
    { name: "label", type: "text" },
    { name: "place", type: "text" },
    { name: "newDevice", type: "checkbox", defaultValue: false },
    { name: "codeAt", type: "date", required: true },
  ],
};

/** Single-use sign-in codes for when the phone is not at hand. Hashes only. */
export const BackupCodes: CollectionConfig = {
  slug: "backup-codes",
  admin: { hidden: true },
  lockDocuments: false,
  access: { read: nobody, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: "user", type: "relationship", relationTo: "users", required: true },
    { name: "codeHash", type: "text", required: true, index: true },
    { name: "usedAt", type: "date" },
  ],
};

const hiddenTable = { admin: { hidden: true }, lockDocuments: false as const, access: { read: nobody, create: nobody, update: nobody, delete: nobody } };

/** Face ID, fingerprint or security key: public keys only (lib/auth/passkeys.ts). */
export const Passkeys: CollectionConfig = {
  slug: "passkeys",
  ...hiddenTable,
  fields: [
    { name: "user", type: "relationship", relationTo: "users", required: true },
    { name: "credentialId", type: "text", required: true, unique: true },
    { name: "publicKey", type: "text", required: true },
    { name: "counter", type: "number", required: true, defaultValue: 0 },
    { name: "transports", type: "text" },
    { name: "label", type: "text", required: true },
    { name: "lastUsedAt", type: "date" },
  ],
};

/** The one-time question a passkey signs: one per session and purpose, minutes long. */
export const PasskeyChallenges: CollectionConfig = {
  slug: "passkey-challenges",
  ...hiddenTable,
  fields: [
    { name: "key", type: "text", required: true, unique: true },
    { name: "user", type: "relationship", relationTo: "users", required: true },
    { name: "challenge", type: "text", required: true },
    { name: "expiresAt", type: "date", required: true },
  ],
};

/** Failed sign-ins and the alerts they raise (`alert` set, once a day). lib/auth/alerts.ts. */
export const SignInFailures: CollectionConfig = {
  slug: "sign-in-failures",
  ...hiddenTable,
  fields: [
    { name: "user", type: "relationship", relationTo: "users", required: true },
    { name: "kind", type: "text", required: true },
    { name: "sid", type: "text", index: true },
    { name: "place", type: "text" },
    { name: "alert", type: "text", unique: true },
    { name: "seenAt", type: "date" },
  ],
};
