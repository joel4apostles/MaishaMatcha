import { useId, type CSSProperties } from "react";

/** One brush stroke: its outline, the line the brush follows, that line's width and length (1000 box). */
export type Stroke = { shape: string; line: string; w: number; len: number };

/**
 * A brush character that can be written by hand: every stroke is a wide line
 * drawn along the brush's path and cut to that stroke's own outline, in the
 * real stroke order. Drawn whole by default; the `ink-go` class (globals.css)
 * writes it once, and long strokes take longer, as they do on paper.
 * Decorative: the meaning always stands beside it in words.
 */
export function Ink({ strokes, ms = 1500, delay = 0, className = "" }: { strokes: Stroke[]; ms?: number; delay?: number; className?: string }) {
  const id = useId();
  // A brush lifts between strokes: 110 units of rest beside each stroke's length.
  const pace = ms / strokes.reduce((sum, s) => sum + s.len + 110, 0);
  const starts = strokes.map((_, i) => strokes.slice(0, i).reduce((sum, s) => sum + s.len + 110, 0) * pace + delay);
  return (
    <svg viewBox="0 0 1000 1000" aria-hidden="true" focusable="false" className={`ink ${className}`.trim()} style={{ "--ink-end": `${Math.round(delay + ms)}ms` } as CSSProperties}>
      {strokes.map((s, i) => (
        <g key={i} clipPath={`url(#${id}${i})`}>
          <clipPath id={`${id}${i}`}>
            <path d={s.shape} />
          </clipPath>
          <path className="ink-line" d={s.line} pathLength={1} strokeWidth={s.w} style={{ "--at": `${Math.round(starts[i])}ms`, "--for": `${Math.round((s.len + 40) * pace)}ms` } as CSSProperties} />
        </g>
      ))}
    </svg>
  );
}

/** A phrase brushed from top to bottom, one character after another, as the page opens. */
export function InkPhrase({ words, className = "" }: { words: Stroke[][]; className?: string }) {
  const each = Math.min(900, 2400 / words.length);
  return (
    <span aria-hidden="true" className={`ink-go flex flex-col text-sumi ${className}`.trim()}>
      {words.map((strokes, i) => (
        <Ink key={i} strokes={strokes} ms={each} delay={250 + i * each} className="size-[1.12em]" />
      ))}
    </span>
  );
}
