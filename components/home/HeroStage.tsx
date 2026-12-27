"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { riseDelay } from "./motion";
import { dragView, isFlick, settleView, stepView, type HeroView } from "@/lib/heroSwipe";

type Words = Record<"film" | "pause" | "play" | "again" | "salon" | "pourOnly" | "back" | "swipe" | "pour", string>;
type Drag = { id: number; x: number; y: number; at: number; from: HeroView; film: boolean; pour: boolean; time: number; lastX: number; lastAt: number; speed: number; on: boolean };

/** Same condition as in globals.css: upright tablets stack, like phones. */
const SIDE_BY_SIDE = "(min-width: 64rem), (min-width: 40rem) and (orientation: landscape)";
/** Where the cup is in the square film, with room above the rim for the header and the stream, as shares of its side. */
const CUP = { x: 0.45, y: 0.53, wide: 0.52, tall: 0.74 };
const STILL = "/images/pour-cup.jpg";

/**
 * The hero's stage (founder, 2026-12-26). It opens on the salon; after a
 * moment the pour slides in beside it, plays once and rests. Then it answers:
 * the pictures drift with the pointer, the divide leans, a swipe (finger,
 * mouse or trackpad) moves between salon, both and film, and dragging across
 * the resting cup pours by hand. The buttons do the same without dragging.
 * Reduced motion: the finished drink, still, with the same swipes and
 * buttons. No JavaScript: the salon and the card.
 * Movement is written to CSS variables on the section (see .hero in
 * globals.css), never to React state, so nothing re-renders per frame.
 */
export function HeroStage({ salon, children, words: w }: { salon: ReactNode; children: ReactNode; words: Words }) {
  const root = useRef<HTMLElement>(null);
  const film = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const motion = useRef({ view: 0, to: 0, v: 0, k: 14, x: 0, y: 0, tx: 0, ty: 0, lean: 0, tl: 0, raf: 0, last: 0, calm: false, arrived: false });
  const size = useRef({ w: 1, h: 1, tall: 56, wide: false, fw: 1, fh: 1 });
  const drag = useRef<Drag | null>(null);
  const hand = useRef(false); // the film can be stepped through by hand
  const seek = useRef<{ want: number | null; busy: boolean; url: string }>({ want: null, busy: false, url: "" });
  const at = useRef<HeroView>(0);
  const resume = useRef(false);
  const [view, setView] = useState<HeroView>(0);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"playing" | "paused" | "ended">("paused");
  const [rest, setRest] = useState(false);
  const [swiped, setSwiped] = useState(false);
  const [poured, setPoured] = useState(false);

  const paint = useCallback(() => {
    const m = motion.current;
    const s = root.current?.style;
    if (!s) return;
    const beyond = Math.max(0, m.view - 1);
    const { w: W, h: H, tall: rested, wide, fw, fh } = size.current;
    const slide = Math.max(0, 1 - m.view);
    const seam = wide ? 50 + m.lean * (1 - Math.min(1, Math.abs(m.view - 1))) - 50 * beyond : 0;
    const tall = wide ? 100 : rested + (100 - rested) * beyond;
    s.setProperty("--slide", slide.toFixed(4));
    s.setProperty("--seam", (seam + (100 - seam) * slide).toFixed(3));
    s.setProperty("--tall", tall.toFixed(3));
    // The film fills its window by transform only: moving the divide never
    // lays the page out again. The cup stays still in the film, so the window
    // is set on CUP, which leaves the hand above it out of the picture.
    const w = (W * (100 - seam)) / 100 + 52;
    const h = (H * tall) / 100 + 40;
    const scale = Math.max(w / fw, h / fh, Math.min(h / (fh * CUP.tall), w / (fw * CUP.wide))) * (1 + slide * 0.12);
    const place = (room: number, picture: number, centre: number) => Math.min(0, Math.max(room - picture, room / 2 - picture * centre));
    const x = (W * seam) / 100 - 26 + place(w, fw * scale, CUP.x) + slide * w * 0.3 - m.x * 22;
    const y = -20 + place(h, fh * scale, CUP.y) - m.y * 14;
    s.setProperty("--film", `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(5)})`);
    // Either picture alone is the whole picture: the card and the veil leave.
    // Not before the film has first arrived, when the salon opens with its card.
    if (m.view > 0.98) m.arrived = true;
    s.setProperty("--card", Math.max(0, 1 - Math.max(beyond, m.arrived ? slide : 0) * 2).toFixed(3));
    s.setProperty("--x", m.x.toFixed(4));
    s.setProperty("--y", m.y.toFixed(4));
  }, []);

  const run = useCallback(() => {
    const m = motion.current;
    if (m.calm) {
      m.view = m.to;
      return paint();
    }
    if (m.raf) return;
    m.last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.032, (now - m.last) / 1000);
      m.last = now;
      if (drag.current?.on && !drag.current.pour) m.view = m.to;
      else {
        // A spring with no bounce: leaves softly, arrives softly.
        m.v += (m.k * (m.to - m.view) - 2 * Math.sqrt(m.k) * m.v) * dt;
        m.view = Math.min(2, Math.max(0, m.view + m.v * dt));
      }
      const ease = 1 - Math.exp(-dt / 0.3);
      m.x += (m.tx - m.x) * ease;
      m.y += (m.ty - m.y) * ease;
      m.lean += (m.tl - m.lean) * (1 - Math.exp(-dt / 0.42));
      const still = Math.abs(m.to - m.view) + Math.abs(m.v) < 0.002 && Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) < 0.002 && Math.abs(m.tl - m.lean) < 0.01;
      if (still) Object.assign(m, { view: m.to, v: 0, x: m.tx, y: m.ty, lean: m.tl, raf: 0 });
      paint();
      if (!still) m.raf = requestAnimationFrame(frame);
    };
    m.raf = requestAnimationFrame(frame);
  }, [paint]);

  const go = useCallback(
    (next: HeroView, stiffness = 60) => {
      const m = motion.current;
      const v = video.current;
      m.to = next;
      m.k = stiffness;
      at.current = next;
      setView(next);
      run();
      if (!v) return;
      // Nobody watches a film that is off the screen.
      if (next === 0 && !v.paused) {
        resume.current = true;
        v.pause();
      } else if (next > 0 && resume.current) {
        resume.current = false;
        void v.play().catch(() => {});
      }
    },
    [run],
  );

  const flush = useCallback(() => {
    const s = seek.current;
    if (s.want === null || s.busy || !hand.current || !video.current) return;
    s.busy = true;
    video.current.currentTime = s.want;
    s.want = null;
  }, []);

  const load = useCallback(() => {
    const v = video.current;
    if (!v) return;
    hand.current = false;
    seek.current.busy = false;
    seek.current.want = null;
    setRest(false);
    v.preload = "auto";
    v.src = window.matchMedia("(min-width: 48rem)").matches ? "/video/pour-cup.mp4" : "/video/pour-cup-phone.mp4";
  }, []);

  /* Sizes are read when they change, never while moving. */
  useEffect(() => {
    const el = root.current;
    const card = el?.querySelector<HTMLElement>("[data-hero-card]");
    if (!el || !card) return;
    const measure = () => {
      const s = size.current;
      s.w = el.clientWidth;
      s.h = el.clientHeight;
      s.wide = window.matchMedia(SIDE_BY_SIDE).matches;
      let top = 0;
      for (let n: HTMLElement | null = card; n && n !== el; n = n.offsetParent as HTMLElement | null) top += n.offsetTop;
      // On phones the film ends just above the card, whatever its words.
      s.tall = Math.min(64, Math.max(38, ((top - 20) / s.h) * 100));
      s.fw = s.fh = Math.max(s.w, s.h); // The film is square.
      el.style.setProperty("--film-size", `${s.fw}px`);
      paint();
    };
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    watch.observe(card);
    return () => watch.disconnect();
  }, [paint]);

  /* The opening: two seconds of salon, then the film, once it can play. */
  useEffect(() => {
    const el = root.current;
    const v = video.current;
    const m = motion.current;
    const s = seek.current;
    if (!el || !v) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const setCalm = () => {
      m.calm = reduced.matches;
      if (m.calm) Object.assign(m, { x: 0, y: 0, tx: 0, ty: 0, lean: 0, tl: 0 });
    };
    setCalm();
    reduced.addEventListener("change", setCalm);
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const still = m.calm || saving;
    let opened = false;
    const start = () => {
      if (opened) return;
      opened = true;
      setOpen(true);
      go(1, 9);
      if (!still) v.play().catch(() => setState("paused"));
    };
    let timer: ReturnType<typeof setTimeout>;
    if (still) {
      v.poster = STILL;
      timer = setTimeout(start, 0);
    } else {
      load();
      timer = setTimeout(() => {
        if (v.readyState >= 3) return start();
        v.addEventListener("canplay", start, { once: true });
        timer = setTimeout(() => {
          v.poster = STILL;
          start();
        }, 6000);
      }, 2000);
    }
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting && !v.paused) {
        resume.current = true;
        v.pause();
      } else if (e.isIntersecting && resume.current && at.current > 0) {
        resume.current = false;
        void v.play().catch(() => {});
      }
    });
    seen.observe(el);
    return () => {
      clearTimeout(timer);
      v.removeEventListener("canplay", start);
      reduced.removeEventListener("change", setCalm);
      seen.disconnect();
      cancelAnimationFrame(m.raf);
      m.raf = 0;
      if (s.url) URL.revokeObjectURL(s.url);
      s.url = "";
    };
  }, [go, load]);

  /* Trackpads: two fingers sideways move one view per swipe. Not passive,
     because the browser would otherwise leave the page ("back"). */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let sum = 0;
    let spent = false;
    let quiet: ReturnType<typeof setTimeout>;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      const next = stepView(at.current, e.deltaX > 0 ? 1 : -1);
      if (!spent && next === at.current) return;
      e.preventDefault();
      clearTimeout(quiet);
      quiet = setTimeout(() => {
        sum = 0;
        spent = false;
      }, 160);
      sum += e.deltaX;
      if (spent || Math.abs(sum) < 40) return;
      spent = true;
      setSwiped(true);
      go(next);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      clearTimeout(quiet);
      el.removeEventListener("wheel", wheel);
    };
  }, [go]);

  useEffect(() => {
    if (view === 1) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && go(1);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [view, go]);

  /* At rest: swap to the copy with a keyframe every four frames. */
  const ended = async () => {
    const v = video.current;
    if (!v || hand.current) return;
    setState("ended");
    new Image().src = STILL;
    try {
      const s = seek.current;
      s.url ||= URL.createObjectURL(await (await fetch("/video/pour-cup-scrub.mp4")).blob());
      if (!v.ended) return; // Played again meanwhile.
      hand.current = true;
      v.poster = STILL;
      v.src = s.url;
      v.addEventListener(
        "loadeddata",
        () => {
          if (!hand.current) return;
          v.currentTime = v.duration - 0.05;
          setRest(true);
        },
        { once: true },
      );
      v.load();
    } catch {
      // No copy, no pouring by hand; the finished drink stays.
    }
  };

  const down = (e: PointerEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (!open || drag.current || e.button !== 0) return;
    // A finger may start anywhere, even on a button: a swipe is not a tap.
    // With a mouse the card keeps its text selection and links.
    if (e.pointerType === "mouse" && target.closest("button, [data-hero-card]")) return;
    const onFilm = film.current?.contains(target) ?? false;
    drag.current = {
      id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, from: at.current, film: onFilm,
      pour: onFilm && hand.current && rest, time: video.current?.currentTime ?? 0, lastX: e.clientX, lastAt: e.timeStamp, speed: 0, on: false,
    };
  };

  const move = (e: PointerEvent<HTMLElement>) => {
    const el = root.current;
    const m = motion.current;
    const d = drag.current;
    if (!el) return;
    if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.x;
      if (!d.on) {
        if (Math.abs(dx) < 8 && Math.abs(e.clientY - d.y) < 8) return;
        if (Math.abs(e.clientY - d.y) > Math.abs(dx)) {
          drag.current = null;
          return;
        }
        d.on = true;
        el.setPointerCapture(e.pointerId);
        el.dataset.dragging = "";
      }
      const dt = e.timeStamp - d.lastAt;
      if (dt > 0) d.speed = d.speed * 0.4 + ((e.clientX - d.lastX) / dt) * 0.6;
      d.lastX = e.clientX;
      d.lastAt = e.timeStamp;
      if (d.pour) {
        // The first moments might still be a swipe.
        if (e.timeStamp - d.at < 160) return;
        const v = video.current!;
        const end = (v.duration || 0) - 0.05;
        seek.current.want = Math.max(0, Math.min(end, d.time + (dx / (film.current!.clientWidth * 0.7)) * end));
        flush();
        if (!poured) setPoured(true);
      } else {
        m.to = dragView(d.from, dx, el.clientWidth * (size.current.wide ? 0.5 : 0.8));
        run();
      }
      return;
    }
    if (e.pointerType !== "mouse" || m.calm || !open) return;
    const r = el.getBoundingClientRect();
    m.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    m.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    m.tl = film.current?.contains(e.target as Node) ? -3 : 5;
    run();
  };

  const up = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    delete root.current?.dataset.dragging;
    if (!d.on) return;
    const dx = e.clientX - d.x;
    // Held still before letting go: no speed left.
    const speed = e.timeStamp - d.lastAt > 90 ? 0 : d.speed;
    if (d.pour) {
      if (!isFlick(dx, e.timeStamp - d.at)) return;
      seek.current.want = d.time;
      flush();
      setSwiped(true);
      return go(stepView(d.from, dx < 0 ? 1 : -1));
    }
    const next = e.type === "pointercancel" ? d.from : settleView(d.from, motion.current.to, speed);
    if (next !== d.from) setSwiped(true);
    go(next);
  };

  const leave = () => {
    Object.assign(motion.current, { tx: 0, ty: 0, tl: 0 });
    if (open) run();
  };

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    resume.current = false;
    if (state === "playing") return v.pause();
    if (state === "ended" || hand.current || !v.src) load();
    void v.play().catch(() => setState("paused"));
  };

  const hint = !open || view === 0 ? null : rest && !poured ? w.pour : !swiped ? w.swipe : null;
  const key = "pointer-events-auto inline-flex min-h-[44px] whitespace-nowrap items-center rounded-[2px] bg-washi px-4 text-sm text-sumi";
  return (
    <section
      ref={root}
      data-open={open || undefined}
      data-view={view}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={leave}
      onDragStart={(e) => e.preventDefault()}
      className="hero dark-band relative -mt-16 flex min-h-[100svh] flex-col overflow-clip bg-sumi pt-16"
    >
      <div className="hero-salon absolute inset-0 overflow-clip">
        <div className="hero-deep">{salon}</div>
        <div aria-hidden="true" className="hero-shade absolute inset-0 bg-sumi" />
      </div>

      <div ref={film} data-rest={rest || undefined} className="hero-film overflow-clip bg-sumi">
        <div className="hero-leave absolute inset-0">
            <video
              ref={video}
              muted
              playsInline
              preload="none"
              aria-label={w.film}
              onPlay={() => setState("playing")}
              onPause={() => setState((s) => (s === "ended" ? s : "paused"))}
              onEnded={() => void ended()}
              onSeeked={() => {
                seek.current.busy = false;
                flush();
              }}
              className="hero-video"
            />
        </div>
      </div>

      <div inert={open && view !== 1} className="hero-card-layer pointer-events-none relative flex flex-1 flex-col justify-end px-5 pb-5 pt-24 sm:px-8 lg:pb-12 lg:px-14">
        <div className="mx-auto w-full max-w-page">{children}</div>
      </div>

      {open ? (
        <div className="hero-keys anim-rise pointer-events-none absolute flex items-center justify-end gap-2" style={riseDelay(1100)}>
          {hint ? <p aria-hidden="true" className="hero-hint mr-auto rounded-[2px] bg-sumi px-4 py-2.5 text-sm text-washi">{hint}</p> : null}
          {view === 1 ? (
            <>
              <button type="button" className={key} onClick={() => go(0)}>
                {w.salon}
              </button>
              <button type="button" className={key} onClick={() => go(2)}>
                {w.pourOnly}
              </button>
            </>
          ) : (
            <button type="button" className={key} onClick={() => go(1)}>
              {w.back}
            </button>
          )}
          {view > 0 ? (
            <button type="button" className={key} onClick={toggle}>
              {state === "playing" ? w.pause : state === "ended" ? w.again : w.play}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
