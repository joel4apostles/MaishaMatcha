"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A brand character with its reading and meaning. It is written once, when it
 * comes into view, and again whenever someone taps it. Without JavaScript, or
 * with reduced motion, it simply stands there.
 */
export function InkCharacter({ children, note, again, className = "", noteClassName = "" }: { children: ReactNode; note?: string; again: string; className?: string; noteClassName?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [run, setRun] = useState<"still" | "blank" | number>("still");

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Already on the screen: it is not taken away to be written again.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.8) return;
    // The server draws it whole; only the browser knows it is below the fold.
    setRun("blank");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setRun(0);
        observer.disconnect();
      },
      { threshold: 0.45 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <figure>
      <button
        ref={ref}
        type="button"
        aria-label={again}
        onClick={() => setRun((r) => (typeof r === "number" ? r + 1 : 0))}
        className={`block cursor-pointer ${className}`.trim()}
      >
        {/* A new key starts the writing from the first stroke. */}
        <span key={run} className={`block ${run === "blank" ? "ink-blank" : run === "still" ? "" : "ink-go"}`}>
          {children}
        </span>
      </button>
      {note ? <figcaption className={`mt-4 text-[0.9375rem] text-sumi/75 ${noteClassName}`.trim()}>{note}</figcaption> : null}
    </figure>
  );
}
