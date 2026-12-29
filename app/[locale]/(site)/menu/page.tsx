import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { useLocale, useTranslations } from "next-intl";
import { Eyebrow } from "@/components/Eyebrow";
import { PageOpening } from "@/components/PageOpening";
import { Reveal } from "@/components/Reveal";
import { inkButtonClass, quietLinkClass } from "@/components/Button";
import { Link } from "@/i18n/navigation";
import { carta, type CartaCategory, type CartaItem } from "@/content/carta";
import { cartaExtras, cartaGroup, itemSlug, priceLines, tastingNotes } from "@/lib/carta";
import { Ink } from "@/components/Ink";
import { InkCharacter } from "@/components/InkCharacter";
import { MatchaChooser } from "@/components/menu/MatchaChooser";
import { ReachNav } from "@/components/ReachNav";
import { teaInk } from "@/lib/teaInk";
import salonBanco from "@/public/images/salon-banco.jpg";
import { formatEuro } from "@/lib/money";
import { pageMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/routing";
import { Numeral } from "@/components/Numeral";
import { siteMapsUrl } from "@/content/site";
import { extraPhotos, matchaPhotos } from "@/lib/drinkPhoto";
import mangoWindow from "@/public/images/drinks/latte-mango-window.jpg";
import { QuietFilm } from "@/components/QuietFilm";
import barThree from "@/public/images/drinks/bar-three.jpg";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "meta.menu" });
  return pageMetadata({
    locale: locale as Locale,
    path: "/menu",
    title: t("title"),
    description: t("description"),
  });
}

export default async function MenuPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <MenuContent />;
}

/** Section markers on the carta: kanji numerals, the brand's motif kit. */
const NUMERALS = ["一", "二", "三", "四", "五", "六"];

const byslug = (slug: string) => carta.find((c) => c.slug === slug);
const hairline = "border-wood/35";

function Numbered({ index, children, id }: { index: number; children: React.ReactNode; id: string }) {
  return (
    <h2 id={id} className="flex items-center gap-3 text-eyebrow uppercase text-sumi/70">
      <Numeral>{NUMERALS[index]}</Numeral>
      {children}
    </h2>
  );
}

function MenuContent() {
  const t = useTranslations("menu");
  const footer = useTranslations("footer");
  const cta = useTranslations("cta");
  const locale = useLocale() as Locale;
  const extras = cartaExtras(locale);
  const pictured = extras.filter((e) => extraPhotos[e.key]);
  const prep = cartaGroup("preparacion-matcha");
  const latteDelta = prep.options.find((o) => o.key === "prep.latte")?.priceDeltaCents ?? 0;
  const index = new Map(carta.map((c, i) => [c.slug, i]));
  const matcha = byslug("matcha");
  const teas = byslug("otros-tes");
  const small = carta.filter((c) => c.slug !== "matcha" && c.slug !== "otros-tes");

  return (
    <>
      <PageOpening eyebrow={t("eyebrow")} title={t("title")} brush="和敬清寂" phrase={t("phrase")} shared="carta" photo={barThree} alt={t("photoAlt")}>
        <p className="mt-8 max-w-[34ch] text-xl leading-relaxed text-sumi/80">{t("intro")}</p>
      </PageOpening>
      <ReachNav
        label={t("sectionsAria")}
        items={[
          ...(matcha ? [{ id: matcha.slug, label: "Matcha" }] : []),
          { id: "extras", label: t("yoursEyebrow") },
          ...(teas ? [{ id: teas.slug, label: t("teasShort") }] : []),
          ...small.map((c) => ({ id: c.slug, label: c.title[locale] })),
        ]}
      />
      {matcha ? (
        <section id={matcha.slug} aria-labelledby={`${matcha.slug}-title`}>
          <MatchaChooser
            heading={
              <Numbered index={index.get(matcha.slug)!} id={`${matcha.slug}-title`}>
                {matcha.title[locale]}
              </Numbered>
            }
            words={{ tea: matcha.title[locale], way: t("way") }}
            ways={[
              { param: "base", label: prep.options[0].label[locale], note: t("usuchaNote"), pictured: false },
              { param: "latte", label: prep.options[1].label[locale], note: t("latteNote"), pictured: true },
            ]}
            teas={matcha.items.map((item) => ({
              slug: itemSlug(item),
              name: item.name,
              about: [item.grade?.[locale], item.origin?.[locale]].filter(Boolean).join(" · "),
              notes: tastingNotes(item, locale),
              hue: item.color,
              photo: matchaPhotos[item.name],
              photoAlt: t("cupAlt", { name: item.name }),
              mark: teaInk(item.name),
              markNote: t(`marks.${itemSlug(item) as "uji" | "nishio" | "kagoshima"}`),
              prepare: cta("create"),
              prices: priceLines(item, locale).map((l) => l.price),
            }))}
          />
          {/* The chooser needs scripts; without them the whole selection is a list. */}
          <noscript>
            <ul className={`${hairline} mx-6 my-10 border-t sm:mx-8 lg:mx-14`}>
              {matcha.items.map((item) => (
                <li key={itemSlug(item)} className="border-b border-wood/30 py-5">
                  <h3 className="font-serif text-2xl font-light">{item.name}</h3>
                  <p className="mt-1 mb-3 text-sumi/80">{item.description[locale]}</p>
                  <Prices item={item} locale={locale} />
                </li>
              ))}
            </ul>
          </noscript>
        </section>
      ) : null}

    <div className="px-6 sm:px-8 lg:px-14">
      <div className="mx-auto max-w-page">

        {/* Your way: the words, then the extras as they look in the cup. */}
        <section id="extras" aria-labelledby="extras-title" className={`grid grid-cols-1 gap-10 pt-20 sm:pt-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16`}>
          <Reveal>
            <Eyebrow>{t("yoursEyebrow")}</Eyebrow>
            <h2 id="extras-title" className="mt-5 text-balance font-serif text-title font-light text-sumi">
              {t("yoursTitle")}
            </h2>
            <p className="measure mt-5 text-sumi/80">{t("yoursBody", { delta: formatEuro(latteDelta, locale) })}</p>
            <div className="mt-6">
              <Link href="/crea" className={quietLinkClass}>
                {cta("create")}
              </Link>
            </div>
          </Reveal>
          <Reveal>
            {/* What changes the look of the drink is shown; the rest is a line. */}
            <ul className="grid grid-cols-3 gap-3 sm:gap-5">
              {pictured.map((extra) => (
                <li key={extra.key}>
                  {extra.key === "extra.pure-mango" ? (
                    // Under 5 seconds and once, so it needs no controls.
                    <QuietFilm src="/video/mango-window.mp4">
                      <Image src={mangoWindow} alt="" placeholder="blur" sizes="(min-width: 1100px) 354px, 33vw" className="aspect-[4/5] h-auto w-full object-cover" />
                    </QuietFilm>
                  ) : (
                    <Image src={extraPhotos[extra.key]} alt="" placeholder="blur" sizes="(min-width: 1100px) 354px, 33vw" className="aspect-[4/5] h-auto w-full object-cover" />
                  )}
                  <div className="mt-3 flex flex-col gap-x-4 sm:flex-row sm:items-baseline sm:justify-between">
                    <p className="text-sm text-sumi sm:text-base">{extra.label}</p>
                    <p className="shrink-0 text-sm text-sumi/85 tabular-nums sm:text-base">+{extra.price}</p>
                  </div>
                  {extra.note ? <p className="mt-0.5 hidden text-sm text-sumi/70 sm:block">{extra.note}</p> : null}
                </li>
              ))}
            </ul>
            <ul className={`mt-8 border-t ${hairline}`}>
              {extras.filter((e) => !extraPhotos[e.key]).map((extra) => (
                <li key={extra.key} className="flex items-baseline justify-between gap-6 border-b border-wood/25 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sumi">{extra.label}</p>
                    {extra.note ? <p className="mt-0.5 text-sm text-sumi/70">{extra.note}</p> : null}
                  </div>
                  <p className="shrink-0 text-sumi/85 tabular-nums">+{extra.price}</p>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        {teas ? (
          <section id={teas.slug} aria-labelledby={`${teas.slug}-title`} className="pt-20 sm:pt-28">
            <Reveal>
              <Numbered index={index.get(teas.slug)!} id={`${teas.slug}-title`}>
                {teas.title[locale]}
              </Numbered>
              <ul className={`mt-8 border-t ${hairline}`}>
                {teas.items.map((item) => (
                  <li
                    key={itemSlug(item)}
                    className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-4 border-b border-wood/30 py-7 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-x-8"
                  >
                    <div className="dark-band grid size-24 place-items-center rounded-full sm:size-28" style={{ backgroundColor: item.color }}>
                      <InkCharacter again={t("writeAgain", { note: t(`marks.${itemSlug(item) as "hojicha" | "black-tea"}`) })} className="w-14 text-washi sm:w-16">
                        <Ink strokes={teaInk(item.name)} />
                      </InkCharacter>
                    </div>
                    <div>
                      <p className="mb-1 text-[0.8125rem] text-sumi/75">{t(`marks.${itemSlug(item) as "hojicha" | "black-tea"}`)}</p>
                      <h3 className="font-serif text-[1.75rem] font-light leading-tight text-sumi sm:text-[2.1rem]">{item.name}</h3>
                      <p className="mt-1.5 max-w-[60ch] text-sumi/80">{item.description[locale]}</p>
                    </div>
                    <Prices item={item} locale={locale} className="col-start-2 sm:col-start-3 sm:text-right" />
                  </li>
                ))}
              </ul>
            </Reveal>
          </section>
        ) : null}

        <div className="grid grid-cols-1 gap-16 pt-20 sm:pt-28 md:grid-cols-2">
          {small.map((category: CartaCategory) => (
            <section key={category.slug} id={category.slug} aria-labelledby={`${category.slug}-title`} className="scroll-mt-10">
              <Reveal>
                <Numbered index={index.get(category.slug)!} id={`${category.slug}-title`}>
                  {category.title[locale]}
                </Numbered>
                <ul className={`mt-8 border-t ${hairline}`}>
                  {category.items.map((item) => (
                    <li key={itemSlug(item)} className="flex items-baseline justify-between gap-6 border-b border-wood/30 py-5">
                      <div className="min-w-0">
                        <h3 className="font-serif text-2xl font-light text-sumi">{item.name}</h3>
                        <p className="mt-1 text-sumi/75">{item.description[locale]}</p>
                      </div>
                      <Prices item={item} locale={locale} className="shrink-0 text-right" />
                    </li>
                  ))}
                </ul>
              </Reveal>
            </section>
          ))}
        </div>

        <footer className="mt-12 flex items-end justify-between gap-6">
          <p className="min-w-0 max-w-[60ch] text-sm text-sumi/70">{t("priceNote")}</p>
          <span
            lang="ja"
            aria-hidden="true"
            className="grid size-9 select-none place-items-center rounded-[2px] border border-sumi/70 font-brush text-[0.85rem] leading-[1.05] text-sumi [writing-mode:vertical-rl]"
          >
            抹茶
          </span>
        </footer>

      </div>
    </div>

      {/* Closing: the carta leads to the bar, and to the bench beside it. */}
      <div className="page-split mt-20 grid grid-cols-1 sm:mt-28 md:grid-cols-[var(--axis)_minmax(0,1fr)]">
        <div className="px-6 py-14 sm:px-8 md:self-center md:px-0 md:pr-12">
          <p className="max-w-[16ch] text-balance font-serif text-title font-light text-sumi">{t("closing")}</p>
          <div className="mt-9">
            <a href={siteMapsUrl} target="_blank" rel="noreferrer" className={inkButtonClass}>
              {footer("directions")}
            </a>
          </div>
        </div>
        <div className="relative aspect-[4/5] overflow-clip max-md:order-first md:aspect-auto md:min-h-[min(80svh,44rem)]">
          <Image src={salonBanco} alt={t("closingAlt")} fill sizes="(min-width: 768px) 50vw, 100vw" placeholder="blur" className="cine object-cover object-[50%_70%]" />
        </div>
      </div>
    </>
  );
}

function Prices({ item, locale, className = "" }: { item: CartaItem; locale: Locale; className?: string }) {
  const t = useTranslations("menu");
  const lines = priceLines(item, locale);
  return (
    <dl className={`grid gap-1 text-sumi/85 ${className}`}>
      {lines.map((line, i) => (
        <div key={line.label ?? i} className="flex items-baseline justify-between gap-4 sm:justify-end">
          <dt className={line.label ? "text-sumi/80" : "sr-only"}>{line.label ?? t("price")}</dt>
          <dd className="font-serif text-xl tabular-nums">{line.price}</dd>
        </div>
      ))}
    </dl>
  );
}
