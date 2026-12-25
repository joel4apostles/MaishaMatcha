"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useNav } from "@payloadcms/ui";
import { BrandMark } from "../../components/BrandMark";

type Item = { href: string; ico: string; label: string };

export function NavMenu({ home, till, day, rest }: { home: string; till: string; day: Item[]; rest: Item[] }) {
  const pathname = usePathname().replace(/\/+$/, "");
  // On a laptop or wider the sidebar is always there (custom.scss draws it);
  // Payload would start it closed, and closed means unreachable by keyboard.
  const { navOpen, setNavOpen } = useNav();
  useEffect(() => {
    if (!navOpen && window.matchMedia("(min-width: 1025px)").matches) setNavOpen(true);
  }, [navOpen, setNavOpen]);
  const known = [...day, ...rest].filter((i) => i.href !== "/admin").some((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  const here = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    // A screen that has no row of its own belongs to "everything else".
    if (href === "/admin/todo") return pathname !== "/admin" && (!known || pathname === href);
    return pathname === href || pathname.startsWith(`${href}/`);
  };
  const list = (items: Item[]) => (
    <ul>
      {items.map((i) => (
        <li key={i.href}>
          <Link href={i.href} data-ico={i.ico} aria-current={here(i.href) ? "page" : undefined}>{i.label}</Link>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="maisha-nav">
      <Link href="/admin" className="maisha-nav__mark" aria-label={home}><BrandMark /></Link>
      <a href="/pos" className="maisha-nav__till" data-ico="pos" target="_blank" rel="noreferrer">{till}</a>
      {list(day)}
      {list(rest)}
    </div>
  );
}
