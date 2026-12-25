import type { CollectionConfig, Field, GlobalConfig } from "payload";

/**
 * Prices are stored as whole cents and shown as euros: every number field
 * whose name ends in "Cents" gets a euro input ("7,40") and a euro cell in
 * lists. One place, so a new price field needs nothing extra. JSON fields are
 * read-only records here and get a plain text view (Payload's own editor
 * loads from a third-party CDN, which the admin's browser rules block).
 */
const strip = (s: string) => s.replace(/ \((céntimos|cents)(?:, ([^)]+))?\)/, (_, __, rest) => (rest ? ` (${rest})` : ""));
const label = <T,>(l: T): T => {
  if (typeof l === "string") return strip(l) as T;
  if (l && typeof l === "object") return Object.fromEntries(Object.entries(l).map(([k, v]) => [k, typeof v === "string" ? strip(v) : v])) as T;
  return l;
};

function field(f: Field): Field {
  if ("tabs" in f) return { ...f, tabs: f.tabs.map((t) => ({ ...t, fields: t.fields.map(field) })) } as Field;
  if ("fields" in f && Array.isArray(f.fields)) return { ...f, fields: f.fields.map(field) } as Field;
  if (f.type === "json") return { ...f, admin: { ...f.admin, components: { ...f.admin?.components, Field: "/cms/components/JsonText#JsonText" } } };
  if (f.type === "number" && f.name.endsWith("Cents")) {
    return {
      ...f,
      label: label(f.label),
      admin: { ...f.admin, components: { ...f.admin?.components, Field: "/cms/components/Money#MoneyField", Cell: "/cms/components/Money#MoneyCell" } },
    } as Field;
  }
  return f;
}

export const inEuros = <T extends CollectionConfig | GlobalConfig>(c: T): T => ({ ...c, fields: c.fields.map(field) });
