import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { formatEuro } from "@/lib/money";
import { fromParam, priceCents, resolveRecipe } from "@/lib/recipe";
import cup from "@/public/images/drinks/latte-fresa-close.jpg";

const RECIPE = "nishio.latte.vaca.pure-fresa";

/**
 * How a cup is built: the camera climbs one strawberry latte, layer by layer,
 * while each layer is named beside it, then steps back to the whole cup and
 * its price on today's carta. The layers' heights are measured on this
 * photograph (globals.css, "cup"): change one and the other must follow.
 */
export function CupScene() {
  const t = useTranslations("home.cup");
  const locale = useLocale() as Locale;
  const price = formatEuro(priceCents(resolveRecipe(fromParam(RECIPE))), locale);
  const steps = [
    { title: t("fruit"), line: t("fruitLine") },
    { title: t("milk"), line: t("milkLine") },
    { title: t("matcha"), line: t("matchaLine") },
    { title: t("whole"), line: t("wholeLine", { price }) },
  ];
  return (
    <div role="group" aria-label={t("aria")} className="scene scene-cup border-t border-wood/25">
      <div className="scene-stage page-split grid grid-cols-1 md:grid-cols-[var(--axis)_minmax(0,1fr)]">
        <div className="cup-words flex flex-col justify-center gap-8 px-6 py-14 sm:px-8 md:px-0 md:pr-12">
          {steps.map((s) => (
            <div key={s.title}>
              <h3 className="text-balance font-serif text-hero font-light text-sumi">{s.title}</h3>
              <p className="mt-4 max-w-[34ch] text-lg text-sumi/80">{s.line}</p>
            </div>
          ))}
        </div>
        <div className="cup-frame relative aspect-[4/5] overflow-clip max-md:order-first md:self-start">
          <div className="cup-camera absolute inset-0">
            <div className="cup-photo absolute">
              <Image src={cup} alt={t("alt")} fill sizes="(min-width: 768px) 75vw, 150vw" placeholder="blur" className="object-cover" />
              <i aria-hidden="true" className="cup-above" />
              <i aria-hidden="true" className="cup-below" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
