"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "@payloadcms/ui";

/** Above the orders list: all, in progress, handed over. */
const BASE = "/admin/collections/orders";
const PROGRESS = `${BASE}?where[status][in]=received,preparing,ready`;
const DONE = `${BASE}?where[status][equals]=collected`;

export function OrderTabs() {
  const { i18n } = useTranslation();
  const q = decodeURIComponent(useSearchParams().toString());
  const on = /status\]\[in\]/.test(q) ? 1 : /status\]\[equals\]=collected/.test(q) ? 2 : /where/.test(q) ? -1 : 0;
  const words = i18n.language === "en" ? ["All", "In progress", "Handed over"] : ["Todos", "En marcha", "Entregados"];
  return (
    <nav className="maisha-tabs" aria-label={i18n.language === "en" ? "Which orders" : "Qué pedidos"}>
      {[BASE, PROGRESS, DONE].map((href, i) => (
        <Link key={href} href={href} aria-current={on === i ? "page" : undefined}>{words[i]}</Link>
      ))}
    </nav>
  );
}
