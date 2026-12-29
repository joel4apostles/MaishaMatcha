"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Image, { type StaticImageData } from "next/image";

export type GalleryDrink = { key: string; src: StaticImageData; line: string };

const roundButton = "grid size-12 place-items-center rounded-full border border-sumi/40 text-xl leading-none text-sumi transition-opacity hover:border-sumi aria-disabled:cursor-default aria-disabled:opacity-30";

/**
 * A row of cups to swipe (or step with the arrows); a tap opens one to the
 * full screen, its photograph growing out of the row and going back to it.
 */
export function DrinkGallery({ drinks, words }: { drinks: GalleryDrink[]; words: { row: string; open: string; close: string; previous: string; next: string; ask: string; asked: string } }) {
  const row = useRef<HTMLUListElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(0);
  const [ends, setEnds] = useState({ start: true, end: false });

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const read = () => {
      const start = el.scrollLeft < 8;
      const end = el.scrollLeft > el.scrollWidth - el.clientWidth - 8;
      setEnds((e) => (e.start === start && e.end === end ? e : { start, end }));
    };
    read();
    el.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      el.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, []);

  const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const step = (by: number) => {
    const el = row.current;
    const [a, b] = el ? Array.from(el.children) as HTMLElement[] : [];
    if (el && a && b) el.scrollBy({ left: by * (b.offsetLeft - a.offsetLeft), behavior: still() ? "auto" : "smooth" });
  };

  /** Carries the photograph between the row and the open view. */
  const carry = (from: Element | null | undefined, to: () => Element | null | undefined, change: () => void) => {
    if (!document.startViewTransition || still()) return change();
    const name = (el: Element | null | undefined, value: string) => (el as HTMLElement | null | undefined)?.style.setProperty("view-transition-name", value);
    name(from, "photo-open");
    const moving = document.startViewTransition(async () => {
      name(from, "none");
      change();
      const target = to();
      name(target, "photo-open");
      // The large photograph may still be on its way: wait a moment, never long.
      const img = target?.querySelector("img");
      if (img) await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 250))]);
    });
    // A second click skips the movement: the state is already right.
    moving.ready.catch(() => {});
    moving.finished.catch(() => {}).finally(() => name(to(), "none"));
  };
  const frame = () => dialog.current?.querySelector("[data-large]");
  const card = (i: number) => row.current?.children[i]?.querySelector("[data-small]");
  const show = (i: number) =>
    carry(card(i), frame, () => {
      flushSync(() => setOpen(i));
      dialog.current?.showModal();
    });
  const close = () => carry(frame(), () => card(open), () => dialog.current?.close());

  return (
    <>
      <div className="hidden px-6 pb-6 sm:block sm:px-8 lg:px-14">
        <div className="mx-auto flex max-w-page justify-end gap-2.5">
        <button type="button" aria-label={words.previous} aria-disabled={ends.start} onClick={() => ends.start || step(-1)} className={roundButton}>
          <span aria-hidden="true">←</span>
        </button>
        <button type="button" aria-label={words.next} aria-disabled={ends.end} onClick={() => ends.end || step(1)} className={roundButton}>
          <span aria-hidden="true">→</span>
        </button>
        </div>
      </div>
      <ul ref={row} aria-label={words.row} className="gallery-row flex snap-x snap-mandatory gap-3 overflow-x-auto pb-16 [scrollbar-width:none] sm:gap-4 sm:pb-24">
        {drinks.map((d, i) => (
          <li key={d.key} className="w-[78%] shrink-0 snap-start sm:w-[min(38vw,27rem)]">
            <button type="button" aria-haspopup="dialog" aria-label={`${words.open} ${d.line}`} onClick={() => show(i)} className="group relative block w-full">
              <span data-small="" className="block overflow-clip">
                <Image src={d.src} alt="" placeholder="blur" sizes="(min-width: 640px) 27rem, 78vw" className="aspect-[4/5] h-auto w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
              </span>
              <span aria-hidden="true" className="absolute bottom-3.5 right-3.5 grid size-11 place-items-center rounded-full bg-washi text-2xl font-light leading-none text-sumi">
                +
              </span>
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        data-drink=""
        aria-labelledby="drink-open"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-washi text-sumi"
      >
        <div className="grid min-h-full grid-cols-1 grid-rows-[62svh_auto] md:grid-cols-2 md:grid-rows-1">
          <div data-large="" className="relative overflow-clip">
            <Image src={drinks[open].src} alt={drinks[open].line} fill placeholder="blur" sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </div>
          <div className="self-center px-6 py-10 sm:px-8 md:px-14">
            <h3 id="drink-open" className="max-w-[18ch] text-balance font-serif text-title font-light">{words.asked}</h3>
            <p className="mt-6 max-w-[34ch] text-lg text-sumi/80">{words.ask}</p>
          </div>
        </div>
        <button type="button" aria-label={words.close} onClick={close} className={`${roundButton} fixed right-5 top-5 bg-washi`}>
          <span aria-hidden="true">×</span>
        </button>
      </dialog>
    </>
  );
}
