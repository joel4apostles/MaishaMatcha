"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { OpenSession } from "@/lib/auth/sessions";
import { askForCode } from "./askCode";
import type { SecurityWords } from "./SecurityView";

type Out = { ok?: boolean; message?: string; codes?: string[] };
const post = (path: string, body: object = {}) =>
  fetch(`/api/security/${path}`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then((r) => r.json() as Promise<Out>)
    .catch((): Out => ({}));

export function SecurityPanel({ w, sessions, left, total, back, askNow }: { w: SecurityWords; sessions: OpenSession[]; left: number; total: number; back: string | null; askNow: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [sure, setSure] = useState(false);
  const asked = useRef(false);

  // An export sent us here for the code: ask, then go back for the file.
  useEffect(() => {
    if (!back || !askNow || asked.current) return;
    asked.current = true;
    // The dialog belongs to the shell, which mounts after its children.
    const t = setTimeout(() => void askForCode().then((ok) => ok && location.assign(back)), 0);
    return () => {
      clearTimeout(t);
      asked.current = false;
    };
  }, [back, askNow]);

  const run = async (work: () => Promise<Out>, then?: (o: Out) => void) => {
    setBusy(true);
    setSay("");
    const out = await work();
    setBusy(false);
    if (!out.ok) return setSay(out.message ?? w.failed);
    then?.(out);
    router.refresh();
  };
  const others = sessions.some((s) => !s.current);

  return (
    <div className="md-two md-security">
      <section aria-labelledby="se-s">
        <h2 id="se-s" className="md-h2"><span>{w.sessions}</span><span>{sessions.length}</span></h2>
        <ul className="md-rows">
          {sessions.map((s) => (
            <li key={s.id}>
              <span className="md-rowtext">
                <span>{s.label ?? w.unknown}{s.newDevice && !s.current ? <em className="md-tag">{w.isNew}</em> : null}</span>
                <span className="md-note">{[s.place, `${w.since} ${s.since}`].filter(Boolean).join(" · ")}</span>
              </span>
              {s.current ? <span className="md-note">{w.you}</span> : (
                <button type="button" className="md-btn" disabled={busy} onClick={() => run(() => post("close-session", { id: s.id }), () => setSay(w.closed))}>
                  {w.close}<span className="sr-only"> {s.label ?? w.unknown}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
        {others ? <button type="button" className="md-btn md-wide" disabled={busy} onClick={() => run(() => post("close-session"), () => setSay(w.closed))}>{w.closeAll}</button> : null}
        <p role="status" className="md-say">{say}</p>

        <h2 className="md-h2"><span>{w.always}</span></h2>
        <ul className="md-rows">
          {w.rules.map(([t, d]) => <li key={t}><span className="md-rowtext"><span>{t}</span><span className="md-note">{d}</span></span></li>)}
        </ul>
      </section>

      <section aria-labelledby="se-c">
        <h2 id="se-c" className="md-h2"><span>{w.codes}</span><span>{left}</span></h2>
        <p className="md-para">{w.codesText} {left ? w.left.replace("{n}", String(left)).replace("{t}", String(total)) : w.none}</p>
        {codes ? (
          <>
            <ul className="md-codes" translate="no">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
            <p className="md-para">{w.once}</p>
            <button type="button" className="md-btn" onClick={() => navigator.clipboard?.writeText(codes.join("\n")).then(() => setCopied(true)).catch(() => undefined)}>{copied ? w.copied : w.copy}</button>
          </>
        ) : (
          <>
            <button type="button" className="md-btn md-ink" disabled={busy} onClick={() => run(() => post("new-backup-codes"), (o) => { setCodes(o.codes ?? null); setCopied(false); })}>{w.make}</button>
            {left ? <p className="md-note">{w.replace}</p> : null}
          </>
        )}

        <h2 className="md-h2"><span>{w.phone}</span></h2>
        <p className="md-para">{w.phoneText}</p>
        <button type="button" className="md-btn" disabled={busy} onClick={() => (sure ? run(() => post("change-phone"), () => location.replace("/admin/setup-totp")) : setSure(true))}>{sure ? w.phoneSure : w.phoneGo}</button>
      </section>
    </div>
  );
}
