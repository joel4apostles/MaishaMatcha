"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useAuth, useTranslation } from "@payloadcms/ui";
import { FRESH_CODE_MESSAGE } from "@/lib/auth/messages";
import { provideAsk } from "./askCode";
import { PasskeyButton } from "./PasskeyButton";

/**
 * Around every admin screen (2026-12-25): the bottom bar on phones, and the
 * "your code, please" dialog. When the server answers a sensitive change with
 * FRESH_CODE_MESSAGE, the dialog opens and, once the code is right, the same
 * request is sent again, so nobody loses what they typed.
 */
const WORDS = {
  es: {
    title: "Tu código", text: "Este cambio es delicado. Escribe el código de seis cifras de tu app.", ok: "Confirmar", cancel: "Cancelar", failed: "No se ha podido. Prueba otra vez.",
    nav: "Secciones", today: "Hoy", orders: "Pedidos", menu: "Carta", members: "Socios", more: "Más",
  },
  en: {
    title: "Your code", text: "This is a sensitive change. Type the six-digit code from your app.", ok: "Confirm", cancel: "Cancel", failed: "That did not work. Try again.",
    nav: "Sections", today: "Today", orders: "Orders", menu: "Menu", members: "Members", more: "More",
  },
} as const;

const TABS = [
  { key: "today", ico: "home", href: "/admin", match: /^\/admin\/?$/ },
  { key: "orders", ico: "orders", href: "/admin/collections/orders", match: /^\/admin\/collections\/orders/ },
  { key: "menu", ico: "menu-items", href: "/admin/collections/menu-items", match: /^\/admin\/collections\/menu-items/ },
  { key: "members", ico: "members", href: "/admin/collections/members", match: /^\/admin\/collections\/members/ },
  { key: "more", ico: "more", href: "/admin/todo", match: /^\/admin\/(?!$|collections\/(orders|menu-items|members))/ },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const lang = i18n.language === "en" ? "en" : "es";
  const w = WORDS[lang];
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const waiting = useRef<{ promise: Promise<boolean>; done: (ok: boolean) => void } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);

  const settle = useCallback((ok: boolean) => {
    dialog.current?.close();
    setAsking(false);
    waiting.current?.done(ok);
    waiting.current = null;
  }, []);

  useEffect(() => {
    const ask = () => {
      // Two requests refused at once share one question.
      if (waiting.current) return waiting.current.promise;
      let done: (ok: boolean) => void = () => undefined;
      const promise = new Promise<boolean>((r) => (done = r));
      waiting.current = { promise, done };
      setError("");
      setAsking(true);
      dialog.current?.showModal();
      if (input.current) {
        input.current.value = "";
        input.current.focus();
      }
      return promise;
    };
    provideAsk(ask);
    const send = window.fetch;
    window.fetch = async (...args) => {
      const res = await send(...args);
      const refused = (res.status === 403 || res.status === 400) && (res.headers.get("content-type") ?? "").includes("json");
      if (!refused || !(await res.clone().text()).includes(FRESH_CODE_MESSAGE)) return res;
      return (await ask()) ? send(...args) : res;
    };
    return () => {
      window.fetch = send;
      provideAsk(null);
    };
  }, []);

  const confirm = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/verify-totp", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: input.current?.value.replace(/\D/g, "") }),
      });
      const out = (await res.json()) as { ok?: boolean; message?: string };
      if (out.ok) settle(true);
      else {
        setError(out.message || w.failed);
        input.current?.select();
      }
    } catch {
      setError(w.failed);
    }
    setBusy(false);
  };

  const signedIn = (user as { _strategy?: string } | null)?._strategy === "totp" && !/^\/admin\/(login|logout|verify-totp|setup-totp|forgot|reset)/.test(pathname);
  // On a record the bottom of the phone belongs to Guardar.
  const editing = /^\/admin\/(collections\/[^/]+\/[^/]+|globals\/)/.test(pathname);

  return (
    <>
      <div data-editing={editing || undefined} className={signedIn ? "maisha-shell" : undefined}>{children}</div>
      {signedIn && !editing ? (
        <nav className="maisha-bar" aria-label={w.nav}>
          {TABS.map((t) => (
            <Link key={t.key} href={t.href} data-ico={t.ico} aria-current={t.match.test(pathname) ? "page" : undefined}>
              {w[t.key]}
            </Link>
          ))}
        </nav>
      ) : null}
      <dialog ref={dialog} className="maisha-code" aria-labelledby="maisha-code-t" onCancel={(e) => { e.preventDefault(); settle(false); }}>
        <form onSubmit={confirm}>
          <h2 id="maisha-code-t">{w.title}</h2>
          <p>{w.text}</p>
          <input ref={input} name="token" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required aria-labelledby="maisha-code-t" aria-describedby="maisha-code-e" />
          <p id="maisha-code-e" role="alert">{error}</p>
          <div className="maisha-code__row">
            <button type="submit" disabled={busy}>{w.ok}</button>
            <button type="button" onClick={() => settle(false)}>{w.cancel}</button>
          </div>
          {asking ? <PasskeyButton lang={lang} onDone={() => settle(true)} /> : null}
        </form>
      </dialog>
    </>
  );
}
