"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { whileNear } from "@/lib/whileNear";

export type ReachItem = { id: string; label: string; mark?: ReactNode };

/** A page's section links, kept in reach under the header; the one being read is marked. */
export function ReachNav({ items, label }: { items: ReachItem[]; label: string }) {
  const ref = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<string | null>(null);

  useEffect(() => {
    const area = ref.current?.parentElement;
    if (!area) return;
    return whileNear(area, () => {
      const line = window.innerHeight * 0.45;
      let current: string | null = null;
      let last = -Infinity;
      for (const { id } of items) {
        const top = document.getElementById(id)?.getBoundingClientRect().top ?? Infinity;
        // Side by side, the first one is current, unless the link to the other was followed.
        if (top < line && (top > last || window.location.hash === `#${id}`)) {
          current = id;
          last = top;
        }
      }
      setNow(current);
    });
  }, [items]);

  // On a phone the row is wider than the screen: bring the current link into it.
  useEffect(() => {
    const row = rowRef.current;
    const link = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && link && row.scrollWidth > row.clientWidth) row.scrollTo({ left: link.offsetLeft - 24, behavior: "instant" });
  }, [now]);

  return (
    <nav ref={ref} aria-label={label} className="sticky top-16 z-20 border-b [@media(max-height:30rem)]:static border-wood/25 bg-washi">
      <div ref={rowRef} className="reach-row relative flex gap-7 overflow-x-auto [scrollbar-width:none] sm:gap-10">
        {items.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            // Two sections side by side share one scroll position, so the tap itself says which.
            onClick={() => setNow(item.id)}
            aria-current={now === item.id ? "true" : undefined}
            className="flex h-13 shrink-0 items-center gap-2.5 border-b-2 border-transparent text-[0.9375rem] text-sumi/75 transition-colors hover:text-sumi aria-[current]:border-matcha aria-[current]:text-sumi focus-visible:-outline-offset-2"
          >
            {item.mark}
            {item.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
