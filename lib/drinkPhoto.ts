import type { StaticImageData } from "next/image";
import { carta } from "@/content/carta";
import type { CatalogItem } from "@/lib/pos/pricing";
import latte from "@/public/images/drinks/latte.jpg";
import mango from "@/public/images/drinks/latte-mango.jpg";
import fresa from "@/public/images/drinks/latte-fresa.jpg";
import ube from "@/public/images/drinks/latte-ube.jpg";

/** The extras we have a real photograph of, each in a matcha latte. */
export const extraPhotos: Record<string, StaticImageData> = {
  "extra.pure-mango": mango,
  "extra.pure-fresa": fresa,
  "extra.ube": ube,
};

const MATCHAS = new Set(carta.find((c) => c.slug === "matcha")?.items.map((i) => i.name));

/**
 * The photograph of exactly this drink, or null. Only a matcha latte, plain
 * or with one pictured extra: any other choice would show a drink the
 * customer did not order, so the caller draws the layers instead.
 */
export function drinkPhoto(name: string, modifierKeys: string[]): StaticImageData | null {
  if (!MATCHAS.has(name) || !modifierKeys.includes("prep.latte")) return null;
  const extras = modifierKeys.filter((k) => k.startsWith("extra."));
  if (extras.length === 0) return latte;
  return extras.length === 1 ? (extraPhotos[extras[0]] ?? null) : null;
}

/** Drinks built in layers have a picture; a mochi or a juice does not. */
export const hasPicture = (item: Pick<CatalogItem, "groups">) => item.groups.some((g) => g.slug.startsWith("preparacion"));
