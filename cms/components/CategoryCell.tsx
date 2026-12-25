import { cache } from "react";
import type { DefaultServerCellComponentProps, Payload } from "payload";

const categoryNames = cache(async (payload: Payload, locale: "es" | "en") => {
  const { docs } = await payload.find({ collection: "menu-categories", locale, depth: 0, limit: 200, pagination: false, overrideAccess: true });
  return new Map(docs.map((d) => [d.id, d.title]));
});

/** The category's name, written by the server: Payload's own cell fetches it
 *  later, and stays on "Loading" when the list is drawn as rows on a phone. */
export async function CategoryCell({ cellData, payload, i18n }: DefaultServerCellComponentProps) {
  const id = typeof cellData === "object" && cellData ? (cellData as { id: number }).id : (cellData as number);
  return <span>{(await categoryNames(payload, i18n.language === "en" ? "en" : "es")).get(id) ?? ""}</span>;
}
