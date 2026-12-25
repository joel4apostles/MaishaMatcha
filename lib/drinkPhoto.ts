import type { StaticImageData } from "next/image";
import { carta } from "@/content/carta";
import type { CatalogItem } from "@/lib/pos/pricing";
import latte from "@/public/images/drinks/latte.jpg";
import lattePortrait from "@/public/images/drinks/latte-portrait.jpg";
import latteNegro from "@/public/images/drinks/latte-negro.jpg";
import latteTall from "@/public/images/drinks/latte-tall.jpg";
import mango from "@/public/images/drinks/latte-mango.jpg";
import fresa from "@/public/images/drinks/latte-fresa.jpg";
import ube from "@/public/images/drinks/latte-ube.jpg";

/** The extras we have a real photograph of, each in a matcha latte. */
export const extraPhotos: Record<string, StaticImageData> = {
  "extra.pure-mango": mango,
  "extra.pure-fresa": fresa,
  "extra.ube": ube,
};

/** Each matcha as a latte at the bar, for its card (three different cups). */
export const matchaPhotos: Record<string, StaticImageData> = { Uji: lattePortrait, Nishio: latteTall, Kagoshima: latte };

const MATCHAS = new Set(carta.find((c) => c.slug === "matcha")?.items.map((i) => i.name));

export type DrinkShot = { photo: StaticImageData; missing: string[] };

/**
 * The closest real photograph of a drink, and the extras it does not show
 * (the caller says so beside it). Lattes only, matcha or black tea: we
 * have no photograph of an usucha or a hojicha yet, so those return null and
 * the caller shows the tea's own colour.
 */
export function drinkPhoto(name: string, modifierKeys: string[]): DrinkShot | null {
  if (!modifierKeys.some((k) => /^prep\..*latte$/.test(k))) return null;
  const extras = modifierKeys.filter((k) => k.startsWith("extra."));
  if (name === "Black Tea") return { photo: latteNegro, missing: extras };
  if (!MATCHAS.has(name)) return null;
  const shown = extras.find((k) => extraPhotos[k]);
  return { photo: shown ? extraPhotos[shown] : latte, missing: extras.filter((k) => k !== shown) };
}

/** Drinks built in layers have a picture; a mochi or a juice does not. */
export const hasPicture = (item: Pick<CatalogItem, "groups">) => item.groups.some((g) => g.slug.startsWith("preparacion"));
