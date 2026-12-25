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
