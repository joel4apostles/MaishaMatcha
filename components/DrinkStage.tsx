"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { DrinkPicture } from "./DrinkPicture";

/**
 * The builder's stage. A first visit opens on the pour at the bar (silent,
 * 9 s of slow motion, once), then rests on the photograph of the drink being chosen. Any
 * choice, or the button, goes straight to the drink; the same button plays
 * the pour again. Reduced motion and shared recipes start on the photograph
 * and never download the film.
 */
export function DrinkStage({
  chosen,
  ...picture
}: {
  /** True once the visitor chose something or arrived with a recipe. */
  chosen: boolean;
  name: string;
  color: string;
  modifierKeys: string[];
  labels: Record<string, string>;
}) {
  const t = useTranslations("create");
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  const drink = `${picture.name} ${picture.modifierKeys.join(" ")}`;
  // Runs again only when the drink changes: a choice always shows the drink.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (chosen) {
      v.pause();
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.play().catch(() => {
      // Autoplay refused (low power mode): the photograph is already there.
    });
  }, [chosen, drink]);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (playing) v.pause();
    else {
      v.currentTime = 0;
      void v.play().catch(() => {});
    }
  };

  return (
    <div className="relative h-full overflow-hidden bg-sumi/5">
      <DrinkPicture {...picture} sizes="(min-width: 768px) 50vw, 100vw" className="h-full" />
      <video
        ref={video}
        muted
        playsInline
        preload="none"
        aria-hidden="true"
        tabIndex={-1}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        className={`absolute inset-0 h-full w-full origin-[45%_88%] object-cover object-[45%_85%] transition-opacity md:scale-[1.4] duration-700 ease-out ${playing ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <source src="/video/pour-cup-phone.mp4" type="video/mp4" media="(max-width: 47.99rem)" />
        <source src="/video/pour-cup.mp4" type="video/mp4" />
      </video>
      <button
        type="button"
        onClick={toggle}
        className="absolute right-3 top-3 inline-flex min-h-[44px] items-center rounded-[2px] bg-washi px-4 text-sm text-sumi transition-opacity hover:opacity-90 md:right-5 md:top-5"
      >
        {playing ? t("stageSkip") : t("stagePlay")}
      </button>
    </div>
  );
}
