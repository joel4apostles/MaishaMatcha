import Image from "next/image";
import { useTranslations } from "next-intl";
import { WORDS } from "@/content/ink/words";
import salonDetalle from "@/public/images/salon-detalle.jpg";
import { Section } from "@/components/Section";
import { Eyebrow } from "@/components/Eyebrow";
import { Headline } from "@/components/Headline";
import { Ink } from "@/components/Ink";
import { InkCharacter } from "@/components/InkCharacter";
import { Reveal } from "@/components/Reveal";
import { ScrollInk } from "@/components/ScrollInk";

/**
 * The quiet moment: Paz's line almost alone, then the stone itself with the
 * light crossing it once and its character written on it, then three lines.
 */
export function Manifesto() {
  const t = useTranslations("home.manifesto");
  return (
    <Section ariaLabel={t("eyebrow")} className="border-t border-wood/25">
      <Reveal>
        <Eyebrow numeral="一">{t("eyebrow")}</Eyebrow>
        <figure className="mt-10 md:mt-14">
          <blockquote lang="es" className="max-w-[11ch] font-serif text-[clamp(2.9rem,7.6vw,8rem)] font-light italic leading-[1.03] tracking-[-0.02em] text-sumi">
            {t("quote")}
          </blockquote>
          {t("quoteNote") ? <p className="mt-6 text-lg text-sumi/75">{t("quoteNote")}</p> : null}
          <figcaption className="mt-6 text-sumi/75">{t("quoteAuthor")}</figcaption>
        </figure>
      </Reveal>

      <div className="stone bleed relative mt-20 h-[64svh] overflow-clip sm:mt-28 md:h-[min(82svh,51rem)]">
        <Image src={salonDetalle} alt={t("stoneAlt")} fill sizes="100vw" placeholder="blur" className="object-cover object-[50%_78%]" />
        <i aria-hidden="true" />
        <i aria-hidden="true" />
        <div className="dark-band absolute bottom-6 left-6 text-washi sm:bottom-10 sm:left-8 lg:left-[max(3.5rem,calc(50%-42.5rem))]">
          <InkCharacter note={t("light")} again={t("lightAgain")} className="w-[clamp(7rem,15vw,14rem)]" noteClassName="!mt-2 !text-washi">
            <Ink strokes={WORDS.光} />
          </InkCharacter>
        </div>
      </div>

      <div className="mt-20 grid grid-cols-1 gap-8 sm:mt-28 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Headline className="!text-2xl md:mt-3 md:!text-3xl">{t("title")}</Headline>
        <div className="space-y-6 md:space-y-9">
          {[t("p1"), t("p2"), t("p3")].map((line) => (
            <ScrollInk key={line} text={line} className="max-w-[20ch] font-serif text-[clamp(1.9rem,3.6vw,3.75rem)] font-light leading-[1.16] text-sumi" />
          ))}
        </div>
      </div>
    </Section>
  );
}
