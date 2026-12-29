import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Eyebrow } from "@/components/Eyebrow";
import { Headline } from "@/components/Headline";
import { Reveal } from "@/components/Reveal";
import { QuietLink } from "@/components/Button";
import { SharedPhoto } from "@/components/SharedPhoto";
import { TastingCard } from "@/components/TastingCard";
import barThree from "@/public/images/drinks/bar-three.jpg";
import { carta } from "@/content/carta";
import { itemSlug } from "@/lib/carta";
import type { Locale } from "@/i18n/routing";

/**
 * The carta on the home page: the three matchas as the same tasting cards
 * the carta page uses (one source, one look), then one way onward. Beside
 * the title, on the right, three drinks served at the bar.
 */
export function MenuPreview() {
  const t = useTranslations("home.menuPreview");
  const menu = useTranslations("menu");
  const cta = useTranslations("cta");
  const locale = useLocale() as Locale;
  const matchas = carta.find((c) => c.slug === "matcha")?.items ?? [];
  return (
    <section aria-label={t("eyebrow")} className="border-t border-wood/25">
      {/* The words on the left like every numbered section (founder,
          2026-11-08); the photograph meets the page's centre line, the
          section's top and the edge of the screen, like every opening. */}
      <div className="page-split grid grid-cols-1 border-b border-wood/25 md:min-h-[min(calc(100svh-4rem),54rem)] md:grid-cols-[var(--axis)_minmax(0,1fr)]">
        <Reveal className="self-center px-6 py-16 sm:px-8 md:px-0 md:pr-12">
          <Eyebrow numeral="三">{t("eyebrow")}</Eyebrow>
          <Headline className="mt-6">{t("title")}</Headline>
          <p className="text-balance mt-6 max-w-[30ch] text-xl leading-relaxed text-sumi/80">{t("line")}</p>
          <div className="mt-8">
            <QuietLink href="/menu">{cta("toMenu")}</QuietLink>
          </div>
        </Reveal>
        <SharedPhoto name="carta">
        <div className="relative aspect-[4/5] overflow-clip md:aspect-auto">
          <Image src={barThree} alt={t("photoAlt")} fill placeholder="blur" sizes="(min-width: 768px) 50vw, 100vw" className="cine object-cover" />
        </div>
        </SharedPhoto>
      </div>
      <Reveal className="px-6 py-16 sm:px-8 sm:py-24 lg:px-14">
        <div className="mx-auto max-w-page">
        {/* Phones: a swipeable row (82% cells, the brand's gallery rule). md+: three columns. */}
        <ul className="-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-2 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8 md:mx-0 md:grid md:grid-cols-3 md:gap-px md:overflow-visible md:border md:border-wood/35 md:bg-wood/35 md:px-0 md:pb-0 [&>li]:w-[82%] [&>li]:shrink-0 [&>li]:snap-start [&>li]:border [&>li]:border-wood/35 md:[&>li]:w-auto md:[&>li]:border-0">
          {matchas.map((item) => (
            <TastingCard key={itemSlug(item)} item={item} locale={locale} prepareLabel={menu("prepare", { name: item.name })} />
          ))}
        </ul>
        </div>
      </Reveal>
    </section>
  );
}
