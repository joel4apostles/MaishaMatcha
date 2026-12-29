import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Eyebrow } from "@/components/Eyebrow";
import { Headline } from "@/components/Headline";
import { Reveal } from "@/components/Reveal";
import { DrinkGallery } from "@/components/DrinkGallery";
import violet from "@/public/images/drinks/made-violet.jpg";
import pink from "@/public/images/drinks/made-pink.jpg";
import cloud from "@/public/images/drinks/made-cloud.jpg";
import pair from "@/public/images/drinks/made-window.jpg";
import magenta from "@/public/images/drinks/made-magenta.jpg";
import hands from "@/public/images/drinks/made-hands.jpg";

const DRINKS = [
  { key: "pair", src: pair },
  { key: "violet", src: violet },
  { key: "pink", src: pink },
  { key: "cloud", src: cloud },
  { key: "magenta", src: magenta },
  { key: "hands", src: hands },
] as const;

/**
 * Real drinks customers asked for at the bar. Most are not on the carta, so
 * they carry no names or prices. Under the recipe builder (`atBar`) the words send anything the
 * builder does not offer to the bar.
 */
export function MadeYourWay({ atBar = false, children }: { atBar?: boolean; children?: ReactNode }) {
  const t = useTranslations("home.made");
  return (
    <section aria-label={t("title")} className="border-t border-wood/25">
      <div className="px-6 pt-16 pb-10 sm:px-8 sm:pt-28 sm:pb-4 lg:px-14">
        <Reveal className="mx-auto max-w-page">
          <Eyebrow numeral={atBar ? undefined : "四"}>{t("eyebrow")}</Eyebrow>
          <Headline className="mt-6">{t("title")}</Headline>
          <p className="mt-6 max-w-[34ch] text-xl leading-relaxed text-sumi/80">{atBar ? t("lineBar") : t("line")}</p>
        </Reveal>
      </div>
      <DrinkGallery
        drinks={DRINKS.map((d) => ({ ...d, line: t(d.key) }))}
        words={{ row: t("title"), open: t("open"), close: t("close"), previous: t("previous"), next: t("next"), ask: t("ask"), asked: t("asked") }}
      />
      {children}
    </section>
  );
}
