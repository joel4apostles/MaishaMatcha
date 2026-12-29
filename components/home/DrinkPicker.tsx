"use client";

import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import Image, { type StaticImageData } from "next/image";
import { Link } from "@/i18n/navigation";
import { inkButtonClass } from "@/components/Button";
import { Eyebrow } from "@/components/Eyebrow";
import { SharedPhoto } from "@/components/SharedPhoto";

const KEPT = "maisha:home-drink";

export type Pick = { param: string; photo: StaticImageData; chip: string; name: string; price: string; hue: string };

/**
 * One latte at a time: a tap on a flavour, or a swipe on the photograph,
 * slides the next cup over the last one. All cups stay mounted, so the next
 * is already decoded, and only transforms move (globals.css, "picker").
 */
export function DrinkPicker({ picks, words }: { picks: Pick[]; words: { eyebrow: string; legend: string; hint: string; cta: string } }) {
  const [{ now, before, back }, setView] = useState<{ now: number; before: number | null; back: boolean }>({ now: 0, before: null, back: false });
  const start = useRef<number | null>(null);
  // Coming back from the builder finds the drink that was chosen.
  useLayoutEffect(() => {
    try {
      const kept = picks.findIndex((p) => p.param === window.sessionStorage.getItem(KEPT));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from the browser, an external system
      if (kept > 0) setView({ now: kept, before: null, back: false });
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);
  const show = (to: number) => {
    const next = (to + picks.length) % picks.length;
    // Compared unwrapped: a swipe past the end still moves the way the finger did.
    try {
      window.sessionStorage.setItem(KEPT, picks[next].param);
    } catch {}
    setView((v) => (next === v.now ? v : { now: next, before: v.now, back: to < v.now }));
  };
  const release = (e: PointerEvent) => {
    const moved = start.current === null ? 0 : e.clientX - start.current;
    start.current = null;
    if (Math.abs(moved) > 40) show(now + (moved < 0 ? 1 : -1));
  };
  const pick = picks[now];

  return (
    <div className="picker relative border-t border-wood/25">
      {picks.map((p, i) => (
        <div key={p.param} aria-hidden="true" className="absolute inset-0 transition-opacity duration-500 ease-out" style={{ backgroundColor: `color-mix(in srgb, ${p.hue} 26%, var(--color-washi))`, opacity: i === now ? 1 : 0 }} />
      ))}
      <div className="page-split relative grid grid-cols-1 md:min-h-[min(calc(100svh-4rem),54rem)] md:grid-cols-[var(--axis)_minmax(0,1fr)]">
        <div className="self-center px-6 py-14 sm:px-8 md:px-0 md:pr-12">
          <Eyebrow className="!text-sumi/80">{words.eyebrow}</Eyebrow>
          <div aria-live="polite" className="min-h-[calc(3.12*var(--text-title)+5.75rem)]">
            <h3 className="mt-6 max-w-[14ch] text-balance font-serif text-title font-light text-sumi">{pick.name}</h3>
            <p className="mt-4 font-serif text-2xl text-sumi tabular-nums">{pick.price}</p>
          </div>
          <fieldset className="mt-8">
            <legend className="sr-only">{words.legend}</legend>
            <div className="flex flex-wrap gap-2.5">
              {picks.map((p, i) => (
                <label
                  key={p.param}
                  className={`option-tile inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-full border py-2 pl-3 pr-4 text-sm transition-colors duration-300 ${i === now ? "border-sumi bg-sumi text-washi" : "border-sumi/50 text-sumi hover:border-sumi"}`}
                >
                  <input type="radio" name="home-drink" className="sr-only" checked={i === now} onChange={() => show(i)} />
                  <span aria-hidden="true" className="size-5 rounded-full ring-1 ring-washi/70" style={{ backgroundColor: p.hue }} />
                  {p.chip}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href={{ pathname: "/crea", query: { r: pick.param } }} className={inkButtonClass}>
              {words.cta}
            </Link>
            <p className="text-sm text-sumi/80">{words.hint}</p>
          </div>
        </div>
        <SharedPhoto name="drink">
          <div
            className="picker-frame relative aspect-[4/5] cursor-grab  select-none overflow-clip active:cursor-grabbing max-md:order-first md:aspect-auto"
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
            {picks.map((p, i) => (
              <div key={p.param} data-cup={i === now ? (before === null ? "still" : back ? "back" : "in") : i === before ? "under" : "away"} aria-hidden={i !== now} className="picker-cup absolute inset-0 overflow-clip">
                <div className="absolute inset-0">
                  <Image src={p.photo} alt={i === now ? p.name : ""} fill draggable={false} sizes="(min-width: 768px) 50vw, 100vw" placeholder="blur" className="object-cover" />
                </div>
              </div>
            ))}
          </div>
        </SharedPhoto>
      </div>
    </div>
  );
}
