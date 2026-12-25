"use client";

import { useState, type FormEvent } from "react";

const WORDS = {
  es: { open: "No tengo el teléfono a mano", label: "Código de repuesto", send: "Entrar", failed: "No se ha podido. Prueba otra vez." },
  en: { open: "I don't have my phone", label: "Backup code", send: "Sign in", failed: "That did not work. Try again." },
};

export function BackupCodeForm({ lang }: { lang: "es" | "en" }) {
  const w = WORDS[lang];
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const code = String(new FormData(e.currentTarget).get("backup") ?? "");
    const out = await fetch("/api/security/backup-code", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) })
      .then((r) => r.json() as Promise<{ ok?: boolean; message?: string }>)
      .catch(() => null);
    // A full load: the session is a different one from here.
    if (out?.ok) return location.replace("/admin/seguridad");
    setError(out?.message || w.failed);
    setBusy(false);
  };
  if (!open) return <button type="button" className="maisha-backup-open" onClick={() => setOpen(true)}>{w.open}</button>;
  return (
    <form onSubmit={submit} className="maisha-backup">
      <label>
        <span>{w.label}</span>
        <input name="backup" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} required autoFocus placeholder="XXXXX-XXXXX" />
      </label>
      <p role="alert">{error}</p>
      <button type="submit" disabled={busy}>{w.send}</button>
    </form>
  );
}
