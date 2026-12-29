import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { site, siteHours, siteMapsUrl } from "@/content/site";
import salonSala from "@/public/images/salon-sala.jpg";
import barKettle from "@/public/images/bar-kettle.jpg";
import salonBanco from "@/public/images/salon-banco.jpg";
import { Section } from "@/components/Section";
import { Eyebrow } from "@/components/Eyebrow";
import { Headline } from "@/components/Headline";
import { Reveal } from "@/components/Reveal";
import { SceneLines, Shutters } from "@/components/Scene";
import { QuietFilm } from "@/components/QuietFilm";

export function TheSpace() {
  const t = useTranslations("home.space");
  const hero = useTranslations("home.hero");
  const footer = useTranslations("footer");
  const locale = useLocale();
  const details = [
    { src: salonSala, alt: t("alt1"), caption: t("caption1") },
    { src: barKettle, alt: t("alt2"), caption: t("caption2"), film: "/video/bar-kettle.mp4" },
    { src: salonBanco, alt: t("alt3"), caption: t("caption3") },
  ];
  const labels = { pause: hero("pause"), again: hero("again") };
  return (
    <Section ariaLabel={t("eyebrow")} className="border-t border-wood/25">
      <Reveal>
        <Eyebrow numeral="五">{t("eyebrow")}</Eyebrow>
        <Headline className="mt-5">{t("title")}</Headline>
        <p className="measure text-balance mt-6 text-lg text-sumi/80">{t("body")}</p>
      </Reveal>

      {/* Edge to edge: the room large, two details beside it. Phones: a swipe row. */}
      <div className="scene scene-space bleed mt-14">
        <div className="scene-stage">
          <div className="space-grid flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-2 [scrollbar-width:none] sm:grid sm:snap-none sm:aspect-[3/2] sm:max-h-[60rem] sm:w-full sm:grid-cols-[2fr_1fr] sm:grid-rows-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-1 sm:overflow-visible sm:px-0 sm:pb-0">
            {details.map((image, i) => {
              const framing = `sm:aspect-auto sm:h-full ${i === 0 ? "sm:object-[50%_60%]" : ""} ${image.film ? "sm:object-[50%_35%]" : ""}`;
              const still = (
                <Image
                  src={image.src}
                  alt={image.alt}
                  sizes={i === 0 ? "(min-width: 640px) 100vw, 135vw" : "(min-width: 640px) 33vw, 82vw"}
                  placeholder="blur"
                  className={`${image.film ? "" : i === 0 ? "scene-drift " : "cine "}aspect-[3/4] h-auto w-full object-cover ${framing}`}
                />
              );
              return (
              <figure
                key={image.caption}
                className={`relative w-[82%] shrink-0 snap-start sm:h-full sm:min-h-0 sm:w-auto sm:shrink ${i === 0 ? "sm:row-span-2" : ""}`}
              >
                <div className="overflow-clip sm:h-full">
                  {image.film ? (
                    <QuietFilm src={image.film} labels={labels} frame="sm:h-full" className="sm:object-[50%_35%]">
                      {still}
                    </QuietFilm>
                  ) : (
                    still
                  )}
                </div>
                <figcaption className="mt-3 text-eyebrow uppercase text-sumi/70 sm:absolute sm:bottom-0 sm:left-0 sm:mt-0 sm:bg-washi sm:px-4 sm:py-2.5 sm:text-sumi/80">
                  {image.caption}
                </figcaption>
              </figure>
              );
            })}
          </div>
          <div aria-hidden="true" className="scene-veil" />
          <Shutters />
          <SceneLines lines={[t("line1"), t("line2")]} />
        </div>
      </div>

      {/* Where and when, set like a colophon: the address large in the serif. */}
      <Reveal className="mt-16 grid grid-cols-1 gap-8 border-t border-wood/25 pt-10 md:grid-cols-2 md:items-end md:gap-0">
        <div>
          <Eyebrow>{t("visitEyebrow")}</Eyebrow>
          <p className="mt-5 font-serif text-[clamp(2rem,3.4vw+0.5rem,3.25rem)] font-light leading-[1.08] text-sumi">
            {site.address}
            <span className="block text-sumi/60">{site.city}</span>
          </p>
        </div>
        <div className="flex flex-col gap-1.5 text-sumi/80 md:pb-[0.35rem]">
          <span>{siteHours(locale)}</span>
          <a
            href={siteMapsUrl}
            rel="noreferrer"
            target="_blank"
            className="inline-flex min-h-[44px] w-fit items-center text-sumi underline decoration-wood/50 underline-offset-4 hover:decoration-sumi/70"
          >
            {footer("directions")}
          </a>
        </div>
      </Reveal>
    </Section>
  );
}
