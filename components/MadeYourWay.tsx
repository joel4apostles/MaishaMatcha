import Image from "next/image";
import { useTranslations } from "next-intl";
import { Eyebrow } from "@/components/Eyebrow";
import { Headline } from "@/components/Headline";
import { Reveal } from "@/components/Reveal";
import { QuietLink } from "@/components/Button";
import violet from "@/public/images/drinks/made-violet.jpg";
import pink from "@/public/images/drinks/made-pink.jpg";
import cloud from "@/public/images/drinks/made-cloud.jpg";
import pair from "@/public/images/drinks/made-window.jpg";
import magenta from "@/public/images/drinks/made-magenta.jpg";
import hands from "@/public/images/drinks/made-hands.jpg";

const DRINKS = [
  { key: "pair", src: pair }, // Large: two rows tall.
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
export function MadeYourWay({ atBar = false }: { atBar?: boolean }) {
  const t = useTranslations("home.made");
  const cta = useTranslations("cta");
  return (
    <section aria-label={t("title")} className="border-t border-wood/25">
      <div className="px-6 pt-16 pb-14 sm:px-8 sm:pt-28 lg:px-14">
        <Reveal className="mx-auto max-w-page">
          <Eyebrow numeral={atBar ? undefined : "四"}>{t("eyebrow")}</Eyebrow>
          <Headline className="mt-6">{t("title")}</Headline>
          <p className="mt-6 max-w-[34ch] text-xl leading-relaxed text-sumi/80">{atBar ? t("lineBar") : t("line")}</p>
          {atBar ? null : (
            <div className="mt-6">
              <QuietLink href="/crea">{cta("create")}</QuietLink>
            </div>
          )}
        </Reveal>
      </div>
      {/* Edge to edge, a hair apart. Phones: a swipeable row (82% cells). */}
      <ul
        tabIndex={0}
        aria-label={t("title")}
        className="flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pt-3 pb-16 [scrollbar-width:none] sm:grid sm:snap-none sm:grid-cols-3 sm:gap-1 sm:overflow-visible sm:px-0 sm:pt-1 sm:pb-0"
      >
        {DRINKS.map((d, i) => (
          <li key={d.key} className={`w-[82%] shrink-0 snap-start overflow-clip sm:w-auto ${i === 0 ? "sm:col-span-2 sm:row-span-2" : ""}`}>
            <Image src={d.src} alt={t(d.key)} placeholder="blur" sizes={i === 0 ? "(min-width: 640px) 67vw, 82vw" : "(min-width: 640px) 33vw, 82vw"} className={`cine aspect-[4/5] h-auto w-full object-cover ${i === 0 ? "sm:h-full" : ""}`} />
          </li>
        ))}
      </ul>
    </section>
  );
}
