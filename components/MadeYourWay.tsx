import Image from "next/image";
import { useTranslations } from "next-intl";
import { Section } from "@/components/Section";
import { Eyebrow } from "@/components/Eyebrow";
import { Headline } from "@/components/Headline";
import { Reveal } from "@/components/Reveal";
import { QuietLink } from "@/components/Button";
import { PourVideo } from "@/components/PourVideo";
import violet from "@/public/images/drinks/made-violet.jpg";
import pink from "@/public/images/drinks/made-pink.jpg";
import cloud from "@/public/images/drinks/made-cloud.jpg";
import sparkling from "@/public/images/drinks/made-sparkling.jpg";
import magenta from "@/public/images/drinks/made-magenta.jpg";
import hands from "@/public/images/drinks/made-hands.jpg";

const DRINKS = [
  { key: "violet", src: violet },
  { key: "pink", src: pink },
  { key: "cloud", src: cloud },
  { key: "sparkling", src: sparkling },
  { key: "magenta", src: magenta },
  { key: "hands", src: hands },
] as const;

/**
 * Real drinks customers asked for at the bar. Most are not on the carta, so
 * they carry no names or prices. On the home page the pour video stands
 * beside the words; under the recipe builder (`atBar`) the words send
 * anything the builder does not offer to the bar.
 */
export function MadeYourWay({ atBar = false }: { atBar?: boolean }) {
  const t = useTranslations("home.made");
  const cta = useTranslations("cta");
  const words = (
    <Reveal>
      <Eyebrow numeral={atBar ? undefined : "四"}>{t("eyebrow")}</Eyebrow>
      <Headline className="mt-5">{t("title")}</Headline>
      <p className="measure mt-5 text-lg text-sumi/80">{atBar ? t("lineBar") : t("line")}</p>
      {atBar ? null : (
        <div className="mt-7">
          <QuietLink href="/crea">{cta("create")}</QuietLink>
        </div>
      )}
    </Reveal>
  );
  return (
    <Section ariaLabel={t("title")} className="border-t border-wood/25">
      {atBar ? (
        words
      ) : (
        <div className="grid grid-cols-1 items-start gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,15rem)] md:gap-16">
          {words}
          <Reveal>
            <PourVideo className="mx-auto w-full max-w-[22rem] md:mr-0" />
          </Reveal>
        </div>
      )}
      <Reveal className="mt-14">
        {/* Phones: a swipeable row (82% cells, the brand's gallery rule). */}
        <ul
          tabIndex={0}
          aria-label={t("title")}
          className="-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0"
        >
          {DRINKS.map((d) => (
            <li key={d.key} className="w-[82%] shrink-0 snap-start sm:w-auto">
              <Image src={d.src} alt={t(d.key)} placeholder="blur" sizes="(min-width: 1100px) 354px, (min-width: 640px) 33vw, 82vw" className="aspect-[4/5] h-auto w-full rounded-[2px] object-cover" />
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  );
}
