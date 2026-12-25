/**
 * The hero is one line of three views: 0 the salon alone, 1 the salon with
 * the film beside it, 2 the film alone. Swiping left brings in the film,
 * swiping right brings back the salon.
 */
export type HeroView = 0 | 1 | 2;

/** Pixels per millisecond; faster than this is a flick, whatever its length. */
const FLICK = 0.4;

export const clampView = (v: number) => Math.min(2, Math.max(0, v));

export const stepView = (from: HeroView, direction: -1 | 1): HeroView => clampView(from + direction) as HeroView;

/** Where the picture is while the finger is down (`dx` in px, left is negative). */
export const dragView = (from: number, dx: number, reach: number) => clampView(from - dx / Math.max(1, reach));

/** Where it comes to rest: a flick moves one step, a slow drag the nearest view. */
export function settleView(from: HeroView, dragged: number, velocity: number): HeroView {
  if (Math.abs(velocity) > FLICK) return stepView(from, velocity < 0 ? 1 : -1);
  return Math.round(clampView(dragged)) as HeroView;
}

/** On the resting cup a slow drag pours, so only a short, quick one is a swipe. */
export const isFlick = (dx: number, ms: number) => ms < 350 && Math.abs(dx) > 40 && Math.abs(dx) / Math.max(1, ms) > FLICK;
