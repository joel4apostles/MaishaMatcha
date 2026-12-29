import { ViewTransition, type ReactNode } from "react";

/**
 * The same photograph on two pages: give both the same `name` and it travels
 * from one place to the other when the visitor follows a link. A name may
 * appear only once per page. The child must be a single element.
 */
export function SharedPhoto({ name, children }: { name?: string; children: ReactNode }) {
  if (!name) return children;
  return (
    <ViewTransition name={`photo-${name}`} share="photo" default="none">
      {children}
    </ViewTransition>
  );
}
