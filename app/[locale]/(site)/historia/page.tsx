import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { useLocale, useTranslations } from "next-intl";
import salonDetalle from "@/public/images/salon-detalle.jpg";
import salonHero from "@/public/images/salon-hero.jpg";
import salonChasen from "@/public/images/salon-chasen.jpg";
import barKettle from "@/public/images/bar-kettle.jpg";
import powder from "@/public/images/matcha-powder.jpg";
import { TEAS } from "@/content/ink/teas";
import { WORDS } from "@/content/ink/words";
import { BrandMark } from "@/components/BrandMark";
import { Ink } from "@/components/Ink";
import { InkCharacter } from "@/components/InkCharacter";
import { ReachNav } from "@/components/ReachNav";
import { ScrollInk } from "@/components/ScrollInk";
import { inkButtonClass, quietLinkClass } from "@/components/Button";
import { Link } from "@/i18n/navigation";
import { PhotoScene } from "@/components/Scene";
import { StageReveal } from "@/components/StageReveal";
import { StageWords } from "@/components/StageWords";
import { Eyebrow } from "@/components/Eyebrow";
import { PageOpening } from "@/components/PageOpening";
import { Headline } from "@/components/Headline";
import { story } from "@/content/story";
import { pageMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "meta.story" });
  return pageMetadata({
    locale: locale as Locale,
    path: "/historia",
    title: t("title"),
    description: t("description"),
  });
}

export default async function StoryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <StoryContent />;
}

const chapter = (id: string) => story.find((c) => c.id === id)!;
const character = (id: string) => (id === "uji" ? TEAS.宇 : WORDS[chapter(id).glyph as keyof typeof WORDS]);
/** Text on the page grid, beside something that runs to the edge of the screen. */
const beside = "px-6 py-16 sm:px-8 md:self-center md:py-20";
const grid = "px-6 sm:px-8 lg:px-14";

/** An act of the story: the place large, its character larger, written as it arrives. */
function Act({ name, when, note, children }: { name: string; when: string; note: string; children: ReactNode }) {
  const t = useTranslations("story");
  return (
    <header className={`act ${grid}`}>
      <div className="mx-auto grid min-h-[calc(100svh-7.25rem)] max-w-page grid-cols-1 content-center items-center gap-x-10 gap-y-8 py-16 md:grid-cols-2">
        <div>
          <h2 className="font-serif text-[clamp(3.6rem,8.6vw,8.75rem)] font-light leading-none tracking-[-0.015em] text-sumi">{name}</h2>
          <p className="mt-5 text-lg text-sumi/75">{when}</p>
        </div>
        <div className="act-mark max-md:order-first md:justify-self-center">
          <InkCharacter note={note} again={t("writeAgain", { note })} className="w-[clamp(13rem,30vw,28rem)] text-matcha">
            {children}
          </InkCharacter>
        </div>
      </div>
    </header>
  );
}

/** A chapter's character, its reading and what it says. */
function Mark({ id, className }: { id: string; className: string }) {
  const t = useTranslations("story");
  const note = chapter(id).note[useLocale() as Locale];
  return (
    <InkCharacter note={note} again={t("writeAgain", { note })} className={`text-matcha ${className}`}>
      <Ink strokes={character(id)} />
    </InkCharacter>
  );
}

function StoryContent() {
  const t = useTranslations("story");
  const cta = useTranslations("cta");
  const locale = useLocale() as Locale;

  /** Era, title and text of one chapter; `mark` stands its character above it. */
  const words = (id: string, mark = false) => {
    const c = chapter(id);
    return (
      <>
        {mark ? (
          <div className="mb-10">
            <Mark id={id} className="w-24 sm:w-28" />
          </div>
        ) : null}
        <StageReveal>
          <div data-s style={{ "--sd": "0ms" } as CSSProperties}>
            <Eyebrow>{c.era[locale]}</Eyebrow>
          </div>
          <Headline as="h3" className="mt-4 !text-[clamp(2.1rem,3.4vw,3.5rem)]">
            <StageWords text={c.title[locale]} baseDelay={120} step={60} />
          </Headline>
          <div data-s style={{ "--sd": "300ms" } as CSSProperties}>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-sumi/80">{c.body[locale]}</p>
          </div>
        </StageReveal>
      </>
    );
  };
  const rikyu = chapter("rikyu");
  const pull = rikyu.pull![locale];

  return (
    <>
      <PageOpening eyebrow={t("eyebrow")} title={t("title")} brush="温故知新" phrase={t("phrase")} photo={salonChasen} alt={t("openingAlt")}>
        <p className="mt-8 max-w-[34ch] text-xl leading-relaxed text-sumi/80">{t("intro")}</p>
      </PageOpening>
      <ReachNav
        label={t("actsAria")}
        items={[
          { id: "china", label: t("acts.china"), mark: <Ink strokes={WORDS.茶} className="size-6" /> },
          { id: "japon", label: t("acts.japan"), mark: <Ink strokes={WORDS.和} className="size-6" /> },
          { id: "murcia", label: t("acts.murcia"), mark: <BrandMark className="h-5 w-auto" /> },
        ]}
      />

      <section id="china" aria-label={t("acts.china")}>
        <Act name={t("acts.china")} when={t("when.china")} note={t("actNotes.china")}>
          <Ink strokes={WORDS.茶} ms={2000} />
        </Act>
        <div className={`${grid} pb-20 sm:pb-28`}>
          <div className="mx-auto max-w-page md:pl-[50%]">{words("tang")}</div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="relative aspect-[4/5] overflow-clip md:aspect-auto md:min-h-[min(80svh,46rem)]">
            <Image src={barKettle} alt={t("whiskAlt")} fill sizes="(min-width: 768px) 50vw, 100vw" placeholder="blur" className="cine object-cover object-[50%_72%]" />
          </div>
          <div className={`${beside} md:px-12 lg:px-20`}>{words("song", true)}</div>
        </div>
      </section>

      <section id="japon" aria-label={t("acts.japan")}>
        <Act name={t("acts.japan")} when={t("when.japan")} note={t("actNotes.japan")}>
          <Ink strokes={WORDS.和} ms={2000} />
        </Act>
        <div className={`${grid} pt-16 pb-20 sm:pt-32 sm:pb-28`}>
          <div className="mx-auto grid max-w-page grid-cols-1 items-center gap-10 md:grid-cols-2">
            <div>{words("eisai")}</div>
            <div className="max-md:order-first md:justify-self-center">
              <Mark id="eisai" className="w-36 md:w-[clamp(10rem,17vw,16rem)]" />
            </div>
          </div>
        </div>
        {/* Rikyū said it with less: one sentence, set large. */}
        <div className={`${grid} py-20 sm:py-32`}>
          <div className="mx-auto max-w-page">
            <Eyebrow>{rikyu.era[locale]}</Eyebrow>
            <h3 className="mt-4 font-serif text-2xl font-light text-sumi sm:text-3xl"><StageWords text={rikyu.title[locale]} /></h3>
            <ScrollInk text={pull} className="mt-10 max-w-[15ch] text-balance font-serif text-[clamp(2.6rem,6.2vw,6.4rem)] font-light leading-[1.05] tracking-[-0.015em] text-sumi" />
            <p className="mt-10 max-w-[46ch] text-lg leading-relaxed text-sumi/80">{rikyu.body[locale].replace(`${pull} `, "")}</p>
          </div>
        </div>
        <div className="page-split grid grid-cols-1 md:grid-cols-[var(--axis)_minmax(0,1fr)]">
          <div className={`${beside} md:px-0 md:pr-12`}>{words("wabisabi", true)}</div>
          <div className="relative aspect-[4/5] overflow-clip max-md:order-first md:aspect-auto md:min-h-[min(80svh,46rem)]">
            <Image src={salonDetalle} alt={t("photoAlt")} fill sizes="(min-width: 768px) 50vw, 100vw" placeholder="blur" className="cine object-cover object-[50%_70%]" />
          </div>
        </div>
        {/* The leaf itself, ground. */}
        <div className="relative mt-20 h-[60svh] overflow-clip sm:mt-28 md:h-[min(74svh,45rem)]">
          <Image src={powder} alt={t("powderAlt")} fill sizes="(max-width: 47.99rem) 195vw, 100vw" placeholder="blur" className="cine object-cover" />
        </div>
        <div className={`${grid} py-20 sm:py-28`}>
          <div className="mx-auto grid max-w-page grid-cols-1 items-center gap-10 md:grid-cols-2">
            <Mark id="cultivo" className="w-36 md:w-[clamp(10rem,17vw,16rem)]" />
            <div>{words("cultivo")}</div>
          </div>
        </div>
        <div className={`${grid} pb-20 sm:pb-28`}>
          <div className="mx-auto grid max-w-page grid-cols-1 items-center gap-10 md:grid-cols-2">
            <div>
              {words("uji")}
              {/* The origin hands over to the three matchas on the carta. */}
              <Link href={{ pathname: "/menu", hash: "matcha" }} className={`${quietLinkClass} mt-6`}>
                {t("toCarta")}
              </Link>
            </div>
            <div className="max-md:order-first md:justify-self-center">
              <Mark id="uji" className="w-36 md:w-[clamp(10rem,17vw,16rem)]" />
            </div>
          </div>
        </div>
      </section>

      <section id="murcia" aria-label={t("acts.murcia")}>
        {/* The last character of the story is our own. */}
        <Act name={t("acts.murcia")} when={t("when.murcia")} note={t("actNotes.murcia")}>
          <BrandMark className="ink-mark h-auto w-full" />
        </Act>
        <div className={`${grid} pb-20 sm:pb-28`}>
          <div className="mx-auto max-w-page md:pl-[50%]">{words("murcia")}</div>
        </div>
        <PhotoScene photo={salonHero} alt={t("arrivalAlt")} lines={[t("arrival1"), t("arrival2")]} position="object-[50%_40%]" />

        {/* Closing: history hands over to the founding list, under the seal. */}
        <div className={`${grid} py-20 sm:py-28`}>
          <div className="mx-auto flex max-w-page items-start justify-between gap-8">
            <div>
              <p className="max-w-[20ch] text-balance font-serif text-title font-light text-sumi">{t("closing")}</p>
              <div className="mt-9">
                <a href={`/${locale}#socios`} className={inkButtonClass}>
                  {cta("joinWaitlist")}
                </a>
              </div>
            </div>
            <span
              lang="ja"
              aria-hidden="true"
              className="grid size-9 shrink-0 select-none place-items-center rounded-[2px] border border-sumi/70 font-brush text-[0.85rem] leading-[1.05] text-sumi [writing-mode:vertical-rl]"
            >
              抹茶
            </span>
          </div>
        </div>
      </section>
    </>
  );
}
