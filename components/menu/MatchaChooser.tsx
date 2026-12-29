"use client";

import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import Image, { type StaticImageData } from "next/image";
import { inkButtonClass } from "@/components/Button";
import { Ink, type Stroke } from "@/components/Ink";
import { Link } from "@/i18n/navigation";

const KEPT = "maisha:carta-matcha";

export type ChooserTea = {
  slug: string;
  name: string;
  /** Grade and region, one line. */
  about: string;
  notes: string;
  hue: string;
  photo: StaticImageData;
  photoAlt: string;
  /** The first character of the region's name, and what it says. */
  mark: Stroke[];
  markNote: string;
  prepare: string;
  /** Prices in the order of `ways`. */
  prices: string[];
};
export type ChooserWay = { param: string; label: string; note: string; pictured: boolean };

/**
 * One matcha at a time: a tap on a name, or a swipe on the cup, slides the
 * next cup over the last while its character is written; the second choice is
 * how to drink it, and every price follows. Same mechanics as DrinkPicker.
 */
export function MatchaChooser({ teas, ways, words, heading }: { teas: ChooserTea[]; ways: ChooserWay[]; words: { tea: string; way: string }; heading: ReactNode }) {
  const [{ now, before, back }, setView] = useState<{ now: number; before: number | null; back: boolean }>({ now: 0, before: null, back: false });
  const [way, setWay] = useState(ways.length - 1);
  const start = useRef<number | null>(null);

  const keep = (tea: number, w: number) => {
    try {
      window.sessionStorage.setItem(KEPT, `${teas[tea].slug}.${ways[w].param}`);
    } catch {}
  };
  // Coming back from the builder finds the same choice.
  useLayoutEffect(() => {
    try {
      const [slug, param] = (window.sessionStorage.getItem(KEPT) ?? "").split(".");
      const tea = teas.findIndex((t) => t.slug === slug);
      const w = ways.findIndex((x) => x.param === param);
      if (tea < 0 || w < 0) return;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from the browser, an external system
      setView({ now: tea, before: null, back: false });
      setWay(w);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  const show = (to: number) => {
    const next = (to + teas.length) % teas.length;
    keep(next, way);
    setView((v) => (next === v.now ? v : { now: next, before: v.now, back: to < v.now }));
  };
  const drink = (w: number) => {
    keep(now, w);
    setWay(w);
  };
  const release = (e: PointerEvent) => {
    const moved = start.current === null ? 0 : e.clientX - start.current;
    start.current = null;
    if (Math.abs(moved) > 40) show(now + (moved < 0 ? 1 : -1));
  };
  const tea = teas[now];
  const { pictured } = ways[way];

  return (
    <div className="grid grid-cols-1 border-b border-wood/25 md:min-h-[min(calc(100svh-7.25rem),52rem)] md:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
      <div
        className="picker-frame relative h-[32svh] min-h-52 cursor-grab select-none overflow-clip active:cursor-grabbing md:h-auto"
        onPointerDown={(e) => {
          if (!e.isPrimary) {
            start.current = null;
            return;
          }
          start.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={release}
        onPointerCancel={() => (start.current = null)}
      >
        {teas.map((t, i) => (
          <div key={t.slug} data-cup={i === now ? (before === null ? "still" : back ? "back" : "in") : i === before ? "under" : "away"} aria-hidden={i !== now} className="picker-cup absolute inset-0 overflow-clip">
            <div className="absolute inset-0">
              <Image src={t.photo} alt={i === now && pictured ? t.photoAlt : ""} fill draggable={false} sizes="(min-width: 768px) 52vw, 100vw" placeholder="blur" className="object-cover" />
              {/* No photograph of this way of drinking it yet: the tea's own colour and its character. */}
              <div aria-hidden="true" className="absolute inset-0 grid place-items-center text-washi transition-opacity duration-300 ease-out" style={{ backgroundColor: t.hue, opacity: pictured ? 0 : 1 }}>
                <span className={`block w-[min(46%,22rem)] ${i === now && !pictured ? "ink-go" : ""}`}><Ink strokes={t.mark} ms={1100} /></span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="chooser-words flex flex-col justify-center px-6 pt-3 pb-10 sm:px-8 md:py-12 md:pl-12 lg:pl-20">
        <div className="max-md:sr-only">{heading}</div>
        <fieldset className="[container-type:inline-size] md:mt-8">
          <legend className="sr-only">{words.tea}</legend>
          <div className="flex justify-between gap-3 border-b border-wood/40">
            {teas.map((t, i) => (
              <label key={t.slug} className={`option-tile -mb-px cursor-pointer border-b-2 pt-2 pb-4 transition-colors duration-300 ${i === now ? "border-sumi text-sumi" : "border-transparent text-sumi/70 hover:text-sumi"}`}>
                <input type="radio" name="carta-matcha" className="sr-only" checked={i === now} onChange={() => show(i)} />
                <span className="block font-serif text-[clamp(1.2rem,7.4cqw,2.35rem)] font-light leading-tight">{t.name}</span>
                <span className="mt-1 block text-[0.9375rem] tabular-nums">{t.prices[way]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* All three stay in the page, one over another, so nothing jumps between them. */}
        <div className="mt-6 grid">
          {teas.map((t, i) => (
            <div key={t.slug} aria-hidden={i !== now} className={`col-start-1 row-start-1 grid grid-cols-[minmax(0,1fr)_auto] gap-6 transition-opacity ease-out ${i === now ? "opacity-100 duration-300" : "invisible opacity-0 duration-0"}`}>
              <div>
                <p className="text-[0.9375rem] font-medium text-leaf">{t.about}</p>
                <p className="mt-2.5 max-w-[32ch] text-lg leading-relaxed text-sumi">{t.notes}</p>
                <p className="mt-2 text-[0.9375rem] text-sumi/75">{t.markNote}</p>
              </div>
              <div aria-hidden="true" className={`w-[clamp(4.75rem,8vw,8rem)] text-center transition-opacity duration-300 ${pictured ? "" : "opacity-0"}`}>
                <span className={`block text-matcha ${i === now ? "ink-go" : ""}`}><Ink strokes={t.mark} ms={1100} /></span>
              </div>
            </div>
          ))}
        </div>

        <fieldset className="mt-5 md:mt-6">
          <legend className="sr-only">{words.way}</legend>
          <div className="grid grid-cols-2 border border-wood/50">
            {ways.map((w, i) => (
              <label key={w.param} className={`option-tile flex min-h-13 cursor-pointer items-center justify-center transition-colors duration-300 ${i === way ? "bg-sumi text-washi" : "text-sumi hover:bg-wood/10"}`}>
                <input type="radio" name="carta-way" className="sr-only" checked={i === way} onChange={() => drink(i)} />
                {w.label}
              </label>
            ))}
          </div>
          <p className="mt-3 text-[0.9375rem] text-sumi/75 max-md:sr-only">{ways[way].note}</p>
        </fieldset>

        <div className="mt-5 flex items-center justify-between gap-6 md:justify-start md:gap-8">
          <p aria-live="polite" className="whitespace-nowrap font-serif text-4xl font-light text-sumi tabular-nums">
            <span className="sr-only">{`${tea.name}, ${ways[way].label}: `}</span>
            {tea.prices[way]}
          </p>
          <Link href={{ pathname: "/crea", query: { r: `${tea.slug}.${ways[way].param}` } }} className={inkButtonClass}>
            {tea.prepare}
          </Link>
        </div>
      </div>
    </div>
  );
}
