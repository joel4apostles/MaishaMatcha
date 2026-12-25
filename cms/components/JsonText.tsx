"use client";

import type { JSONFieldClientComponent } from "payload";
import { FieldLabel, useField } from "@payloadcms/ui";

/** A stored record, to read. These fields are written by the server only. */
export const JsonText: JSONFieldClientComponent = ({ field, path: given }) => {
  const { value, path } = useField<unknown>({ potentiallyStalePath: given });
  return (
    <div className="field-type json-text">
      <FieldLabel label={field.label} path={path} />
      <pre className="maisha-json">{value == null ? "·" : JSON.stringify(value, null, 2)}</pre>
    </div>
  );
};
