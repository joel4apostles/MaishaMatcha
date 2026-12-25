import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { useLocale, useTranslations } from "next-intl";
import { Eyebrow } from "@/components/Eyebrow";
import { Reveal } from "@/components/Reveal";
import { inkButtonClass, quietLinkClass } from "@/components/Button";
import { Link } from "@/i18n/navigation";
import { carta, type CartaCategory, type CartaItem } from "@/content/carta";
import { cartaExtras, cartaGroup, itemSlug, priceLines } from "@/lib/carta";
import { TastingCard } from "@/components/TastingCard";
import { formatEuro } from "@/lib/money";
import { pageMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/routing";
import { Numeral } from "@/components/Numeral";
import { siteMapsUrl } from "@/content/site";
import { extraPhotos } from "@/lib/drinkPhoto";
import lattePortrait from "@/public/images/drinks/latte-portrait.jpg";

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

function Swatch({ color, size = "size-11" }: { color: string; size?: string }) {
  // The drink, seen from above.
  return <span aria-hidden="true" className={`${size} shrink-0 rounded-full ring-1 ring-sumi/15`} style={{ backgroundColor: color }} />;
}

function MenuContent() {
  const t = useTranslations("menu");
  const footer = useTranslations("footer");
  const cta = useTranslations("cta");
  const locale = useLocale() as Locale;
  const extras = cartaExtras(locale);
  const pictured = extras.filter((e) => extraPhotos[e.key]);
  const latteDelta = cartaGroup("preparacion-matcha").options.find((o) => o.key === "prep.latte")?.priceDeltaCents ?? 0;
  const index = new Map(carta.map((c, i) => [c.slug, i]));
  const matcha = byslug("matcha");
  const teas = byslug("otros-tes");
  const small = carta.filter((c) => c.slug !== "matcha" && c.slug !== "otros-tes");

  return (
    <div className="px-6 sm:px-8">
      <div className="mx-auto max-w-[1100px] pb-24 sm:pb-32">
        {/* Opening: the title, and one brushed phrase standing beside it. */}
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6 pt-12 pb-12 sm:gap-12 sm:pt-20 sm:pb-20 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,26rem)]">
          <Reveal>
            <Eyebrow>{t("eyebrow")}</Eyebrow>
            <h1 className="mt-6 max-w-[12ch] text-balance font-serif text-hero font-light text-sumi">{t("title")}</h1>
            <p className="measure mt-7 text-lg text-sumi/80">{t("intro")}</p>
          </Reveal>
          <div>
            <span
              lang="ja"
              aria-hidden="true"
              className="ink-write block select-none font-brush text-[clamp(1.9rem,2vw+1.2rem,3.25rem)] leading-[1.12] text-sumi [writing-mode:vertical-rl]"
              style={{ animationDelay: "300ms" }}
            >
              和敬清寂
            </span>
            <span className="sr-only">{t("phrase")}</span>
          </div>
          <Image
            src={lattePortrait}
            alt={t("photoAlt")}
            priority
            placeholder="blur"
            sizes="(min-width: 768px) 26rem, 100vw"
            className="col-span-2 mt-4 h-auto w-full rounded-[2px] md:col-span-1 md:mt-0"
          />
        </header>

        {/* Jump to a section (a long page on a phone). */}
        <nav aria-label={t("sectionsAria")} className={`grid grid-cols-2 gap-x-6 border-y ${hairline} py-1 sm:flex sm:flex-wrap sm:gap-x-8`}>
          {carta.map((c) => (
            <a
              key={c.slug}
              href={`#${c.slug}`}
              className="inline-flex min-h-[44px] items-center text-sm text-sumi/80 underline decoration-wood/40 underline-offset-4 transition-colors hover:text-sumi hover:decoration-sumi/70"
            >
              {c.title[locale]}
            </a>
          ))}
        </nav>

        {matcha ? (
          <section id={matcha.slug} aria-labelledby={`${matcha.slug}-title`} className="scroll-mt-24 pt-20 sm:pt-24">
            <Reveal>
              <Numbered index={index.get(matcha.slug)!} id={`${matcha.slug}-title`}>
                {matcha.title[locale]}
              </Numbered>
            </Reveal>
            <ul className={`mt-10 grid grid-cols-1 gap-px border ${hairline} bg-wood/35 md:grid-cols-3`}>
              {matcha.items.map((item) => (
                <TastingCard key={itemSlug(item)} item={item} locale={locale} prepareLabel={t("prepare", { name: item.name })} />
              ))}
            </ul>
          </section>
        ) : null}

        {/* Your way: the words, then the extras as they look in the cup. */}
        <section id="extras" aria-labelledby="extras-title" className={`mt-20 grid scroll-mt-24 grid-cols-1 gap-10 border-t ${hairline} pt-12 sm:mt-28`}>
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
                  <Image src={extraPhotos[extra.key]} alt="" placeholder="blur" sizes="(min-width: 1100px) 354px, 33vw" className="aspect-[4/5] h-auto w-full rounded-[2px] object-cover" />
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
          <section id={teas.slug} aria-labelledby={`${teas.slug}-title`} className="scroll-mt-24 pt-20 sm:pt-28">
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
                    <Swatch color={item.color} />
                    <div>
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
            <section key={category.slug} id={category.slug} aria-labelledby={`${category.slug}-title`} className="scroll-mt-24">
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

        {/* Closing: the carta leads to the bar. */}
        <Reveal className="mt-16 max-w-3xl">
          <p className="font-serif text-2xl font-light text-sumi">{t("closing")}</p>
          <div className="mt-7">
            <a href={siteMapsUrl} target="_blank" rel="noreferrer" className={inkButtonClass}>
              {footer("directions")}
            </a>
          </div>
        </Reveal>
      </div>
    </div>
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
