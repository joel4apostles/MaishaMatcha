/** What a person types for a price, to whole cents. null = empty, undefined = not a price. */
export function centsFromText(text: string): number | null | undefined {
  const t = text.replace(/[€\s]/g, "");
  if (!t) return null;
  const m = /^(-?)(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(t);
  if (!m) return undefined;
  const cents = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0"));
  return m[1] ? -cents : cents;
}

export const textFromCents = (cents: number | null | undefined) =>
  typeof cents === "number" && Number.isFinite(cents) ? (cents / 100).toFixed(2).replace(".", ",") : "";
