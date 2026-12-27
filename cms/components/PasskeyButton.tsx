"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { browserSupportsWebAuthn, startAuthentication, type PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";

const WORDS = {
  es: { go: "Usar Face ID o huella", failed: "No se ha podido confirmar. Prueba otra vez o usa el código." },
  en: { go: "Use Face ID or fingerprint", failed: "That could not be confirmed. Try again or use the code." },
};
const post = (path: string, body: object = {}) =>
  fetch(`/api/security/${path}`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then((r) => r.json() as Promise<{ ok?: boolean; message?: string; options?: PublicKeyCredentialRequestOptionsJSON }>)
    .catch(() => null);

/**
 * The passkey in place of the six-digit code. Shows only when this person has
 * one. The question is fetched beforehand: Safari wants the face or finger
 * asked for straight from the tap, with nothing awaited in between.
 */
export function PasskeyButton({ lang, onDone }: { lang: "es" | "en"; onDone: () => void }) {
  const w = WORDS[lang];
  const [options, setOptions] = useState<PublicKeyCredentialRequestOptionsJSON | null>(null);
  const [busy, setBusy] = useState(false);
  const asking = useRef(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => (browserSupportsWebAuthn() ? ((await post("passkey-options"))?.options ?? null) : null), []);
  useEffect(() => {
    let here = true;
    // Never while the face or finger is being asked for: it would replace the question.
    const get = () => void (asking.current || load().then((o) => here && setOptions(o)));
    get();
    // A question lasts five minutes; a page left open gets a new one.
    const again = setInterval(get, 4 * 60_000);
    return () => {
      here = false;
      clearInterval(again);
    };
  }, [load]);

  const go = async () => {
    if (!options) return;
    asking.current = true;
    setBusy(true);
    setError("");
    const response = await startAuthentication({ optionsJSON: options }).catch(() => null);
    const out = response ? await post("passkey", { response }) : null;
    if (out?.ok) return onDone();
    // Each question is answered once: get the next one ready.
    setError(out?.message || w.failed);
    setOptions((await load()) ?? options);
    asking.current = false;
    setBusy(false);
  };
  if (!options) return null;
  return (
    <div className="maisha-passkey">
      <button type="button" disabled={busy} onClick={go}>{w.go}</button>
      <p role="alert">{error}</p>
    </div>
  );
}
