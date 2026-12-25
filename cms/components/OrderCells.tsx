"use client";

import type { DefaultCellComponentProps } from "payload";
import { useTranslation } from "@payloadcms/ui";

type Line = { name?: string; quantity?: number; modifiers?: { label?: string }[] | null };

/** "Nishio, latte, avena": what was ordered, in the orders list. */
export function OrderLinesCell({ cellData, rowData }: DefaultCellComponentProps) {
  const lines = (Array.isArray(cellData) ? cellData : Array.isArray(rowData?.lines) ? rowData.lines : []) as Line[];
  const text = lines
    .map((l) => [(l.quantity ?? 1) > 1 ? `${l.quantity} ${l.name}` : l.name, ...(Array.isArray(l.modifiers) ? l.modifiers : []).map((m) => (m.label ?? "").toLowerCase())].filter(Boolean).join(", "))
    .join(" + ");
  return <span>{text}</span>;
}

const STATES = {
  es: { received: "Recibido", preparing: "Preparando", ready: "Listo", collected: "Entregado", cancelled: "Anulado" },
  en: { received: "Received", preparing: "Preparing", ready: "Ready", collected: "Collected", cancelled: "Voided" },
} as Record<string, Record<string, string>>;

/** In progress in ink, ready in green, the rest as plain text. */
export function OrderStateCell({ cellData }: DefaultCellComponentProps) {
  const { i18n } = useTranslation();
  const state = String(cellData ?? "");
  return <span className="maisha-state" data-state={state}>{STATES[i18n.language === "en" ? "en" : "es"][state] ?? state}</span>;
}
