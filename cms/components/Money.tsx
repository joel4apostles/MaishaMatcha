"use client";

import { useState } from "react";
import type { DefaultCellComponentProps, NumberFieldClientComponent } from "payload";
import { FieldDescription, FieldError, FieldLabel, useField, useTranslation } from "@payloadcms/ui";
import { centsFromText, textFromCents } from "@/lib/euroInput";

/** A price typed in euros, saved in cents (see cms/money.ts). */
export const MoneyField: NumberFieldClientComponent = ({ field, path: given, readOnly }) => {
  const { value, setValue, showError, disabled, path } = useField<number | null>({ potentiallyStalePath: given });
  // What is being typed, until it is left; then the saved value speaks again.
  const [typed, setTyped] = useState<string | null>(null);
  const locked = Boolean(readOnly || disabled || field.admin?.readOnly);
  const bad = typed !== null && centsFromText(typed) === undefined;
  const id = `field-${path.replace(/\./g, "__")}`;
  return (
    <div className={["field-type", "number", "maisha-money", (showError || bad) && "error", locked && "read-only"].filter(Boolean).join(" ")} style={{ width: field.admin?.width }}>
      <FieldLabel label={field.label} path={path} required={field.required} />
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError || bad} />
        <span className="maisha-money__box">
          <input
            id={id}
            name={path}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            disabled={locked}
            aria-invalid={bad || showError}
            value={typed ?? textFromCents(value)}
            onChange={(e) => {
              setTyped(e.target.value);
              const cents = centsFromText(e.target.value);
              // Half a price is kept on screen but never saved as something else.
              setValue(cents === undefined ? Number.NaN : cents);
            }}
            onBlur={() => {
              if (!bad) setTyped(null);
            }}
          />
          <span aria-hidden="true">€</span>
        </span>
      </div>
      <FieldDescription description={field.admin?.description} path={path} />
    </div>
  );
};

export function MoneyCell({ cellData }: DefaultCellComponentProps) {
  const { i18n } = useTranslation();
  if (typeof cellData !== "number") return null;
  return <span className="maisha-price">{new Intl.NumberFormat(i18n.language === "en" ? "en-GB" : "es-ES", { style: "currency", currency: "EUR" }).format(cellData / 100)}</span>;
}
