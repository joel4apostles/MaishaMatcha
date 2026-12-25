import type { ElementType, ReactNode } from "react";

/**
 * Section rhythm: generous vertical whitespace (≥ 4rem mobile, ≥ 6rem desktop)
 * and a capped content width. Whitespace is the primary material.
 */
export function Section({
  children,
  as: Tag = "section",
  id,
  className = "",
  innerClassName = "",
  labelledBy,
  ariaLabel,
}: {
  children: ReactNode;
  as?: ElementType;
  id?: string;
  className?: string;
  innerClassName?: string;
  labelledBy?: string;
  ariaLabel?: string;
}) {
  return (
    <Tag
      id={id}
      aria-labelledby={labelledBy}
      aria-label={ariaLabel}
      className={`px-6 py-16 sm:px-8 lg:px-14 sm:py-28 lg:py-36 ${className}`.trim()}
    >
      <div className={`mx-auto w-full max-w-page ${innerClassName}`.trim()}>
        {children}
      </div>
    </Tag>
  );
}
