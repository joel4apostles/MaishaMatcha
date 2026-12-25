"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

/** Mouse and trackpad screens scrub; must match the `.film` rule in globals.css. */
const SCRUB = "(min-width: 48rem) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const STEPS = ["step1", "step2", "step3"] as const;

/**
 * The pour, as a scene. With a mouse the section holds still and the matcha
 * pours as the page scrolls, each step inking in as it happens. On touch it
 * plays once in slow motion, with a pause control (WCAG 2.2.2). Reduced
 * motion and no JavaScript: the finished drink and the three steps.
 * The scrub file has a keyframe every 4 frames, so seeking is smooth; it is
 * only fetched when the scene is a screen away.
 */
export function PourFilm({ children }: { children: ReactNode }) {
  const t = useTranslations("home.menuPreview");
  const scene = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const steps = useRef<HTMLOListElement>(null);
  const [touch, setTouch] = useState(false);
  const [state, setState] = useState<"idle" | "playing" | "paused" | "ended">("idle");

  useEffect(() => {
    const el = scene.current;
    const v = video.current;
    if (!el || !v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      v.poster = "/images/pour-last.jpg";
      return;
    }
    const scrub = window.matchMedia(SCRUB).matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the browser on mount
    setTouch(!scrub);

    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        v.preload = "auto";
        v.src = scrub ? "/video/pour-scrub.mp4" : window.innerWidth < 768 ? "/video/pour-720.mp4" : "/video/pour.mp4";
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(el);

    if (!scrub) {
      const seen = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          seen.disconnect();
          v.play().catch(() => setState("paused"));
        },
        { threshold: 0.5 },
      );
      seen.observe(v);
      return () => {
        near.disconnect();
        seen.disconnect();
      };
    }

    let raf = 0;
    let at = 0;
    const tick = () => {
      const rect = el.getBoundingClientRect();
      const room = rect.height - window.innerHeight;
      const progress = room > 0 ? Math.min(1, Math.max(0, -rect.top / room)) : 1;
      // Ease toward the scroll position, like a camera operator would.
      const target = progress * Math.max(0, (v.duration || 0) - 0.05);
      at += (target - at) * 0.14;
      if (v.readyState >= 2 && !v.seeking && Math.abs(v.currentTime - at) > 0.02) v.currentTime = at;
      steps.current?.querySelectorAll("li").forEach((li, i) => {
        li.style.opacity = progress >= [0, 0.3, 0.62][i] ? "1" : "0.45";
      });
      raf = requestAnimationFrame(tick);
    };
    const live = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(tick);
    });
    live.observe(el);
    return () => {
      near.disconnect();
      live.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (state === "playing") v.pause();
    else {
      if (state === "ended") v.currentTime = 0;
      void v.play().catch(() => {});
    }
  };

  return (
    <div ref={scene} className="film">
      <div className="film-stage page-split grid grid-cols-1 md:grid-cols-[var(--axis)_minmax(0,1fr)]">
        <div className="flex flex-col justify-center px-6 py-16 sm:px-8 md:px-0 md:py-12 md:pr-12">
          {children}
          <ol ref={steps} className="mt-10 md:mt-14">
            {STEPS.map((k) => (
              <li key={k} className="border-t border-wood/35 py-4 font-serif text-[1.625rem] font-light leading-tight text-sumi transition-opacity duration-500 ease-out">
                {t(k)}
              </li>
            ))}
          </ol>
        </div>
        <div className="relative aspect-square overflow-clip bg-sumi md:aspect-auto">
          <video
            ref={video}
            poster="/images/pour-first.jpg"
            muted
            playsInline
            preload="none"
            aria-label={t("videoAlt")}
            onPlay={() => setState("playing")}
            onPause={() => setState((s) => (s === "ended" ? s : "paused"))}
            onEnded={() => setState("ended")}
            className="absolute inset-0 h-full w-full object-cover object-[35%_50%]"
          />
          {touch ? (
            <button type="button" onClick={toggle} className="absolute bottom-3 right-3 inline-flex min-h-[44px] items-center rounded-[2px] bg-washi px-4 text-sm text-sumi">
              {state === "playing" ? t("videoPause") : state === "ended" ? t("videoAgain") : t("videoPlay")}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
