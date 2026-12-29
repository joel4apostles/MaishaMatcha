import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { drinkPhoto } from "@/lib/drinkPhoto";
import { formatEuro } from "@/lib/money";
import { fromParam, priceCents, recipeModifierKeys, resolveRecipe } from "@/lib/recipe";
import { DrinkPicker, type Pick } from "./DrinkPicker";

/** Drinks we have a photograph of, as the builder's own share codes. */
const RECIPES = ["nishio.latte.vaca.no", "nishio.latte.vaca.pure-mango", "nishio.latte.vaca.pure-fresa", "nishio.latte.vaca.ube", "black-tea.latte.vaca.no"];

/** Choose a latte by its flavour; the builder opens with the same drink. Names and prices come from the carta. */
export function PickYours() {
  const t = useTranslations("home.pick");
  const locale = useLocale() as Locale;
  const picks = RECIPES.flatMap((param): Pick[] => {
    const r = resolveRecipe(fromParam(param));
    const shot = drinkPhoto(r.tea.name, recipeModifierKeys(r));
    if (!shot) return [];
    const extra = r.extras[0];
    const label = extra?.label[locale];
    return [
      {
        param,
        photo: shot.photo,
        chip: label ?? (r.tea.name === "Black Tea" ? r.tea.name : "Matcha"),
        name: label ? t("with", { tea: r.tea.name, extra: label === "Ube" ? "ube" : label.charAt(0).toLowerCase() + label.slice(1) }) : t("plain", { tea: r.tea.name }),
        price: formatEuro(priceCents(r), locale),
        hue: extra?.hue ?? r.tea.color,
      },
    ];
  });
  return <DrinkPicker picks={picks} words={{ eyebrow: t("eyebrow"), legend: t("legend"), hint: t("hint"), cta: t("cta") }} />;
}
