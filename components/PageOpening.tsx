import type { ReactNode } from "react";
import Image, { type StaticImageData } from "next/image";
import { WORDS } from "@/content/ink/words";
import { Eyebrow } from "./Eyebrow";
import { InkPhrase } from "./Ink";
import { SharedPhoto } from "./SharedPhoto";

/**
 * The opening every inner page shares: the words on the left, on the page
 * grid, and one photograph on the right that runs to the edge of the screen
 * and up to the header. `compact` keeps it short on pages people come to
 * use (ordering). Phones: the words, then the photograph edge to edge.
 */
export function PageOpening({
  eyebrow,
  title,
  brush,
  phrase,
  photo,
  alt,
  photoClass = "",
  compact = false,
  shared,
  children,
}: {
  eyebrow: string;
  title: string;
  /** The phrase brushed beside the title (characters of content/ink/words.ts), and its meaning for screen readers. */
  brush: string;
  phrase: string;
  photo: StaticImageData;
  alt: string;
  photoClass?: string;
  compact?: boolean;
  /** Set when another page shows the same photograph under this name. */
  shared?: string;
  children?: ReactNode;
}) {
  return (
    <header
      className={`page-split grid grid-cols-1 border-b border-wood/25 md:grid-cols-[var(--axis)_minmax(0,1fr)] ${compact ? "md:min-h-[min(60svh,34rem)]" : "md:min-h-[min(calc(100svh-4rem),54rem)]"}`}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6 px-6 py-14 sm:px-8 md:gap-8 md:py-20 md:pl-0 md:pr-10 lg:pr-16">
        <div>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="mt-7 max-w-[12ch] text-balance font-serif text-hero font-light text-sumi">{title}</h1>
          {children}
        </div>
        <div className="self-start md:self-center">
          <InkPhrase words={[...brush].map((c) => WORDS[c as keyof typeof WORDS])} className="text-[clamp(1.9rem,2vw+1.2rem,3.5rem)]" />
          <span className="sr-only">{phrase}</span>
        </div>
      </div>
      <SharedPhoto name={shared}>
      <div className={`hero-unveil relative overflow-clip md:aspect-auto ${compact ? "aspect-[3/2]" : "aspect-[4/5]"}`}>
        <div className={`${compact ? "" : "opening-leave "}absolute inset-0`}>
        <Image
          src={photo}
          alt={alt}
          fill
          priority
          placeholder="blur"
          sizes="(min-width: 768px) 50vw, 100vw"
          className={`hero-settle object-cover ${photoClass}`.trim()}
        />
        </div>
      </div>
      </SharedPhoto>
    </header>
  );
}
