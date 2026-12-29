"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { inkButtonClass } from "@/components/Button";
import { Link } from "@/i18n/navigation";
import { SharedPhoto } from "@/components/SharedPhoto";
import { DrinkStage } from "@/components/DrinkStage";
import type { Locale } from "@/i18n/routing";
import { itemSlug } from "@/lib/carta";
import { formatEuro } from "@/lib/money";
import {
  DEFAULT_RECIPE,
  SAVED_KEY,
  type SavedRecipe,
  addSaved,
  parseSaved,
  type RecipeIds,
  builderExtras,
  builderMilks,
  builderTeas,
  displayCode,
  fromParam,
  optionSuffix,
  prepOptionsFor,
  recipeModifierKeys,
  priceCents,
  resolveRecipe,
  toParam,
} from "@/lib/recipe";

/** One line of the printed list: a mark, the name, a quiet note, the price. */
function Choice({
  type,
  name,
  checked,
  onChange,
  label,
  note,
  price,
}: {
  type: "radio" | "checkbox";
  name?: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  note?: string;
  price?: string;
}) {
  return (
    <label className="option-tile group grid min-h-[60px] cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 border-b border-wood/30 py-3.5">
      <input type={type} name={name} className="sr-only" checked={checked} onChange={onChange} />
      <span
        aria-hidden="true"
        className={`grid size-[1.125rem] place-items-center border transition-colors duration-200 ${type === "radio" ? "rounded-full" : "rounded-[2px]"} ${
          checked ? "border-sumi bg-sumi" : "border-sumi/45 group-hover:border-sumi"
        }`}
      >
        {checked ? (
          type === "radio" ? (
            <span className="size-1.5 rounded-full bg-washi" />
          ) : (
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-washi">
              <path d="M2 6.5l2.6 2.6L10 3.5" />
            </svg>
          )
        ) : null}
      </span>
      <span className="min-w-0">
        <span className={`block font-serif text-[1.625rem] font-light leading-tight transition-colors duration-200 ${checked ? "text-sumi" : "text-sumi/75 group-hover:text-sumi"}`}>{label}</span>
        {note ? <span className="mt-0.5 block text-[0.9375rem] leading-snug text-sumi/70">{note}</span> : null}
      </span>
      {price ? <span className="text-sumi/85 tabular-nums">{price}</span> : <span />}
    </label>
  );
}

function Step({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="flex w-full flex-wrap items-baseline gap-x-3 border-b border-sumi/70 pb-3 text-eyebrow font-medium uppercase text-sumi/80">
        {title}
        {note ? <span className="normal-case tracking-normal text-sumi/70">{note}</span> : null}
      </legend>
      {children}
    </fieldset>
  );
}

/** "Ceremonial premium" from "Ceremonial premium. Dulzor natural, ..." */
const firstClause = (text: string) => text.split(".")[0];

export function RecipeBuilder({ children }: { children: ReactNode }) {
  const t = useTranslations("create");
  const locale = useLocale() as Locale;
  const [ids, setIds] = useState<RecipeIds>(DEFAULT_RECIPE);
  // The stage plays the pour until a drink is chosen (or arrives by link).
  const [chosenOnce, setChosenOnce] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  // The phone price bar steps aside when the card itself or the footer is
  // on screen (never covers the card, the legal links or the locale switch).
  const [barHidden, setBarHidden] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [saved, setSaved] = useState<SavedRecipe[]>([]);
  const [recipeName, setRecipeName] = useState("");
  const [savedNote, setSavedNote] = useState("");
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Only write to the URL after a real choice: a pristine visit or a shared
  // link must never have its address rewritten out from under it.
  const interacted = useRef(false);

  const choose = (updater: (s: RecipeIds) => RecipeIds) => {
    interacted.current = true;
    setChosenOnce(true);
    setIds(updater);
  };

  // Prefill from a shared link (?r=...). Read after hydration on purpose:
  // the page is statically rendered, so the server never sees the query.
  // Before paint, so a drink carried from another page is never replaced on screen.
  useLayoutEffect(() => {
    const param = new URLSearchParams(window.location.search).get("r");
    if (param) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from the URL, an external system
      setIds(fromParam(param));
      setChosenOnce(true);
    }
    // Saved recipes live on this device only; storage may be blocked.
    try {
      setSaved(parseSaved(window.localStorage.getItem(SAVED_KEY)));
    } catch {}
  }, []);

  const persist = (next: SavedRecipe[]) => {
    setSaved(next);
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    } catch {}
  };

  function saveRecipe(e: React.FormEvent) {
    e.preventDefault();
    if (!recipeName.trim()) return;
    persist(addSaved(saved, recipeName, toParam(ids)));
    setSavedNote(t("savedAs", { name: recipeName.trim() }));
    setRecipeName("");
  }

  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    [],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection, client only
    setCanShare(typeof navigator.share === "function");
    const targets = [document.getElementById("receta"), document.querySelector("footer")].filter(
      (el): el is HTMLElement => el !== null,
    );
    const visible = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      }
      setBarHidden(visible.size > 0);
    });
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const recipe = useMemo(() => resolveRecipe(ids), [ids]);
  const price = formatEuro(priceCents(recipe), locale);
  const code = displayCode(recipe);
  const prep = prepOptionsFor(recipe.tea);
  const picture = {
    name: recipe.tea.name,
    color: recipe.tea.color,
    modifierKeys: recipeModifierKeys(recipe),
    labels: Object.fromEntries(recipe.extras.map((e) => [e.key, e.label[locale]])),
  };

  useEffect(() => {
    // Canonical share URL: origin + localized path + the recipe, nothing else.
    const share = `${window.location.origin}${window.location.pathname}?r=${toParam(ids)}`;
    if (interacted.current) window.history.replaceState(null, "", share);

    let cancelled = false;
    import("qrcode-generator")
      .then(({ default: qrcode }) => {
        if (cancelled) return;
        const qr = qrcode(0, "M");
        qr.addData(share);
        qr.make();
        setQrSvg(qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true }));
      })
      .catch(() => {
        // Chunk failed to load: the bordered placeholder stays; code and link still work.
      });
    return () => {
      cancelled = true;
    };
  }, [ids]);

  async function shareLink() {
    const share = `${window.location.origin}${window.location.pathname}?r=${toParam(ids)}`;
    if (canShare) {
      try {
        await navigator.share({ title: t("cardTitle"), text: displayCode(recipe), url: share });
        return;
      } catch {
        // Share sheet dismissed or unavailable: fall back to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(share);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard unavailable: the URL bar already holds the link.
    }
  }

  const chosen = [
    recipe.tea.name,
    recipe.prep.label[locale],
    recipe.milk?.label[locale],
    ...recipe.extras.map((e) => e.label[locale]),
  ]
    .filter(Boolean)
    .join(" · ");

  const order = (
    <Link href={{ pathname: "/pedir", query: { r: toParam(ids) } }} className={inkButtonClass}>
      {t("orderThis", { price })}
    </Link>
  );

  return (
    <div className="recipe-builder">
      {/* The list on the page grid; the drink beside it, held in view to the
          edge of the screen. Phones: the drink stays on top while choosing. */}
      <div className="page-split md:grid md:grid-cols-[var(--axis)_minmax(0,1fr)]">
        <header className="px-6 pt-14 pb-10 sm:px-8 md:px-0 md:pt-20 md:pb-14 md:pr-12">{children}</header>

        <div className="sticky top-16 z-20 h-[42svh] md:static md:col-start-2 md:row-span-2 md:row-start-1 md:h-auto">
          <div className="flex h-full flex-col md:sticky md:top-16 md:h-[calc(100svh-4rem)]">
            <div className="min-h-0 flex-1">
              <SharedPhoto name="drink">
                <DrinkStage chosen={chosenOnce} {...picture} />
              </SharedPhoto>
            </div>
            <div className="hidden items-center justify-between gap-6 border-t border-wood/30 bg-washi px-8 py-5 md:flex">
              <p className="text-balance font-serif text-2xl font-light leading-snug text-sumi">{chosen}</p>
              <div className="shrink-0">{order}</div>
            </div>
          </div>
        </div>

        <div className="space-y-14 px-6 pt-10 pb-20 sm:px-8 md:px-0 md:pt-0 md:pb-24 md:pr-12">
          <Step title={t("stepTea")}>
            {builderTeas.map((tea) => {
              const slug = itemSlug(tea);
              return (
                <Choice
                  key={slug}
                  type="radio"
                  name="tea"
                  checked={ids.tea === slug}
                  onChange={() => choose((s) => ({ ...s, tea: slug }))}
                  label={tea.name}
                  note={firstClause(tea.description[locale])}
                  price={formatEuro(tea.priceCents, locale)}
                />
              );
            })}
          </Step>

          <Step title={t("stepPrep")}>
            {(["base", "latte"] as const).map((kind) => {
              const option = prep[kind];
              return (
                <Choice
                  key={kind}
                  type="radio"
                  name="prep"
                  checked={ids.prep === kind}
                  onChange={() => choose((s) => ({ ...s, prep: kind }))}
                  label={option.label[locale]}
                  note={option.note?.[locale] ?? (kind === "latte" ? t("latteNote") : undefined)}
                  price={option.priceDeltaCents ? `+${formatEuro(option.priceDeltaCents, locale)}` : undefined}
                />
              );
            })}
          </Step>

          {ids.prep === "latte" ? (
            <Step title={t("stepMilk")}>
              <div className="grid grid-cols-2 gap-x-8">
                {builderMilks.map((milk) => {
                  const key = optionSuffix(milk);
                  return (
                    <Choice key={key} type="radio" name="milk" checked={ids.milk === key} onChange={() => choose((s) => ({ ...s, milk: key }))} label={milk.label[locale]} />
                  );
                })}
              </div>
            </Step>
          ) : null}

          <Step title={t("stepExtras")} note={t("stepExtrasNote")}>
            {builderExtras.map((extra) => {
              const key = optionSuffix(extra);
              const on = ids.extras.includes(key);
              return (
                <Choice
                  key={key}
                  type="checkbox"
                  checked={on}
                  onChange={() =>
                    choose((s) => ({
                      ...s,
                      extras: builderExtras.map(optionSuffix).filter((k) => (k === key ? !on : s.extras.includes(k))),
                    }))
                  }
                  label={extra.label[locale]}
                  note={extra.note?.[locale]}
                  price={`+${formatEuro(extra.priceDeltaCents, locale)}`}
                />
              );
            })}
          </Step>
        </div>
      </div>

      {/* The recipe card: what to show at the bar, and what to keep. */}
      <div id="receta" className="scroll-mt-16 border-t border-wood/25 px-6 py-16 sm:px-8 md:py-24 lg:px-14">
        <div className="mx-auto grid max-w-page grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <h2 className="text-eyebrow uppercase text-sumi/70">{t("cardTitle")}</h2>
            <p className="mt-5 text-balance font-serif text-4xl font-light leading-[1.15] text-sumi">{chosen}</p>
            <dl className="mt-8 space-y-2 border-t border-wood/25 pt-5">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-eyebrow uppercase text-sumi/70">{t("codeLabel")}</dt>
                <dd className="font-medium tracking-wide text-sumi">{code}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-eyebrow uppercase text-sumi/70">{t("priceLabel")}</dt>
                <dd className="font-serif text-3xl text-sumi tabular-nums">{price}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-sumi/70">{t("priceNote")}</p>
            <div className="mt-8 md:hidden">{order}</div>
          </div>

          <div>
            <div className="flex items-center gap-6 lg:flex-col lg:items-start">
            {qrSvg ? (
              <div
                aria-hidden="true"
                className="h-32 w-32 shrink-0 [&_svg]:h-full [&_svg]:w-full"
                // Our own deterministic QR SVG output (no user input reaches it).
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            ) : (
              <div aria-hidden="true" className="h-32 w-32 shrink-0 rounded-[2px] border border-wood/25" />
            )}
              <p className="max-w-[26ch] text-sumi/80">{t("cardHint")}</p>
            </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={shareLink}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] border border-wood/50 px-6 py-2.5 text-sm font-medium text-sumi transition-colors duration-200 hover:border-sumi/60 active:opacity-75"
            >
              {canShare ? t("shareLink") : t("copyLink")}
            </button>
            <span aria-live="polite" className="text-sm text-sumi/70">
              {copied ? t("copied") : ""}
            </span>
          </div>
          </div>

        <section aria-labelledby="mis-recetas" >
          <h3 id="mis-recetas" className="text-eyebrow uppercase text-sumi/70">
            {t("savedTitle")}
          </h3>
          <form onSubmit={saveRecipe} className="mt-4 flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <label htmlFor="recipe-name" className="sr-only">
                {t("savedName")}
              </label>
              <input
                id="recipe-name"
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                maxLength={40}
                placeholder={t("savedName")}
                enterKeyHint="done"
                autoComplete="off"
                className="block min-h-[48px] w-full border-b border-wood/40 bg-transparent py-2 text-base text-sumi placeholder:text-sumi/60 focus:border-sumi"
              />
            </div>
            <button
              type="submit"
              disabled={!recipeName.trim()}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[2px] border border-wood/50 px-5 text-sm font-medium text-sumi hover:border-sumi/60 disabled:opacity-40"
            >
              {t("save")}
            </button>
          </form>
          <p aria-live="polite" className="mt-2 min-h-[1.25rem] text-sm text-sumi/70">
            {savedNote}
          </p>
          {saved.length ? (
            <ul className="mt-2">
              {saved.map((x) => (
                <li key={x.name} className="flex items-center justify-between gap-2 border-b border-wood/25">
                  <button
                    type="button"
                    onClick={() => choose(() => fromParam(x.r))}
                    aria-current={x.r === toParam(ids) ? "true" : undefined}
                    className="flex min-h-[48px] min-w-0 flex-1 items-center text-left aria-[current=true]:font-medium"
                  >
                    <span className="truncate">{x.name}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={t("savedRemove", { name: x.name })}
                    onClick={() => persist(saved.filter((y) => y.name !== x.name))}
                    className="flex h-11 w-11 shrink-0 items-center justify-center text-sumi/60"
                  >
                    <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                      <path d="M4 4l12 12M16 4L4 16" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-sumi/70">{t("savedEmpty")}</p>
          )}
        </section>
        </div>
      </div>

      {/* Phones: the live price stays in reach while choosing. */}
      <div
        aria-hidden={barHidden || undefined}
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-wood/30 bg-washi px-6 py-3 transition-transform duration-300 ease-out motion-reduce:transition-none md:hidden ${
          barHidden ? "pointer-events-none translate-y-full" : "translate-y-0"
        }`}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-sumi/75">{chosen}</p>
            <p className="font-serif text-xl text-sumi tabular-nums" aria-live="polite">
              {price}
            </p>
          </div>
          <a
            href="#receta"
            tabIndex={barHidden ? -1 : undefined}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[2px] bg-sumi px-6 text-sm font-medium tracking-wide text-washi active:opacity-75"
          >
            {t("viewCard")}
          </a>
        </div>
      </div>
    </div>
  );
}
