"use client";

import { useLayoutEffect, ViewTransition, type ReactNode } from "react";

/**
 * Page to page: the old page fades out quickly, the new one fades in, and a
 * photograph both pages share (SharedPhoto) moves to its new place. A
 * template is remounted on every navigation, so the transition runs each
 * time. Browsers without view transitions, and reduced motion, just change
 * page. `data-moved` marks a visit that already navigated once: openings are
 * then shown at once instead of being unveiled again (globals.css).
 */
export default function SiteTemplate({ children }: { children: ReactNode }) {
  useLayoutEffect(
    () => () => {
      document.documentElement.dataset.moved = "";
    },
    [],
  );
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      {/* Next scrolls this element into view: the margin keeps it below the sticky header. */}
      <div className="scroll-mt-[65px]">{children}</div>
    </ViewTransition>
  );
}
