"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A short silent film over its own still (the child). It plays once, the
 * first time most of it is on screen, and rests on its last frame. Reduced
 * motion, data saving or a refused autoplay leave the still, and nothing is
 * downloaded before it is needed. A film longer than 5 seconds must pass
 * `labels`: the visitor can then stop it, or see it again.
 */
export function QuietFilm({
  src,
  className = "",
  frame = "",
  labels,
  children,
}: {
  src: string;
  /** Framing, the same as the still's. */
  className?: string;
  /** Size of the box itself; by default it takes the still's. */
  frame?: string;
  labels?: { pause: string; again: string };
  children: ReactNode;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [shown, setShown] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saving || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        v.play().catch(() => {
          // Autoplay refused (low power mode): the still is already there.
        });
      },
      { threshold: 0.6 },
    );
    seen.observe(v);
    return () => seen.disconnect();
  }, []);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (playing) v.pause();
    else {
      if (v.ended) v.currentTime = 0;
      void v.play().catch(() => {});
    }
  };

  return (
    <div className={`relative overflow-clip ${frame}`.trim()}>
      {children}
      <video
        ref={video}
        src={src}
        muted
        playsInline
        preload="none"
        aria-hidden="true"
        tabIndex={-1}
        onPlaying={() => {
          setShown(true);
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${shown ? "opacity-100" : "opacity-0"} ${className}`.trim()}
      />
      {labels ? (
        <button
          type="button"
          onClick={toggle}
          className="absolute bottom-3 right-3 inline-flex min-h-[44px] items-center rounded-[2px] bg-washi px-4 text-sm text-sumi transition-opacity hover:opacity-90 sm:bottom-0 sm:right-0"
        >
          {playing ? labels.pause : labels.again}
        </button>
      ) : null}
    </div>
  );
}
