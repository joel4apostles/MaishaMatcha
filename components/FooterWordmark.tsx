"use client";

import { usePathname } from "@/i18n/navigation";
import { BrandWordmark } from "./BrandWordmark";

/** The closing wordmark: monumental on the home page, small everywhere else. */
export function FooterWordmark({ size }: { size: "small" | "large" }) {
  const home = usePathname() === "/";
  if (home !== (size === "large")) return null;
  return size === "small" ? (
    <BrandWordmark className="mb-6 h-14 w-auto text-matcha" />
  ) : (
    <div aria-hidden="true" className="mx-auto max-w-page select-none pb-10 text-matcha/40 sm:pb-16">
      <BrandWordmark className="h-auto w-full" />
    </div>
  );
}
