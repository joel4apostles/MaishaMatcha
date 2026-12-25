import type { AdminViewServerProps, Payload } from "payload";
import Link from "next/link";
import { DefaultTemplate } from "@payloadcms/next/templates";
import { Gutter } from "@payloadcms/ui";
import { EntityType, groupNavItems } from "@payloadcms/ui/shared";
import { hasRole, verifiedBackOffice } from "@/lib/auth/roles";
import { COLLECTION_NOTES, COLLECTION_NOTES_EN, DASH, SECONDARY } from "@/lib/dashboard";
import { madridDay } from "@/lib/reports";
import { setupState } from "@/lib/setupState";

/**
 * "Todo lo demás": what does not belong in the sidebar of every day. Quick
 * actions, the set-up list, the accountant's files, and every collection by
 * group with its count. The dashboard itself stays about today.
 */
type Label = string | Record<string, string>;
type Entity = { label: Label; slug: string; type: string };

export async function EverythingView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult;
  const { payload } = req;
  const lang: "es" | "en" = req.i18n.language === "en" ? "en" : "es";
  const T = DASH[lang];
  const notes = lang === "en" ? COLLECTION_NOTES_EN : COLLECTION_NOTES;
  const text = (l: Label) => (typeof l === "string" ? l : (l[lang] ?? l.es ?? ""));
  const allowed = verifiedBackOffice(req.user, "owner", "manager");

  const groups = allowed
    ? groupNavItems(
        [
          ...payload.config.collections.filter((c) => visibleEntities.collections.includes(c.slug as never)).map((entity) => ({ type: EntityType.collection, entity })),
          ...payload.config.globals.filter((g) => visibleEntities.globals.includes(g.slug as never)).map((entity) => ({ type: EntityType.global, entity })),
        ] as Parameters<typeof groupNavItems>[0],
        permissions,
        req.i18n,
      )
    : [];
  const [steps, counts] = allowed
    ? await Promise.all([
        setupState(payload, lang),
        Promise.all(
          groups.flatMap((g) => g.entities.filter((e) => e.type === EntityType.collection)).map(async (e) => {
            const c = await payload.count({ collection: e.slug as Parameters<Payload["count"]>[0]["collection"], overrideAccess: true }).catch(() => null);
            return [e.slug, c?.totalDocs ?? null] as const;
          }),
        ).then((x) => new Map<string, number | null>(x)),
      ])
    : [[], new Map<string, number | null>()];
  const done = steps.filter((s) => s.done).length;
  const month = madridDay().label.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const nextMonth = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;

  const entityLink = (e: Entity) => (
    <li key={e.slug}>
      <Link href={e.type === EntityType.global ? `/admin/globals/${e.slug}` : `/admin/collections/${e.slug}`} data-ico={e.slug}>
        <span className="md-row">
          <span>{text(e.label)}</span>
          {counts.get(e.slug) != null ? <span className="md-count">{counts.get(e.slug)}</span> : null}
        </span>
        {notes[e.slug] ? <span className="md-note">{notes[e.slug]}</span> : null}
      </Link>
    </li>
  );
  const shortcuts = [
    { href: "/admin/seguridad", ico: "security", label: lang === "en" ? "Security" : "Seguridad" },
    { href: "/admin/cajas", ico: "boxes", label: T.boxes },
    { href: "/admin/collections/members?where[tier][equals]=waitlist", ico: "waitlist", label: T.waitlist },
    ...(hasRole(req.user, "owner") ? [{ href: "/admin/invitar", ico: "invite", label: T.invite }] : []),
    { href: "/admin/collections/menu-items/create", ico: "menu-items", label: T.newProduct },
    { href: "/admin/collections/events/create", ico: "events", label: T.newEvent },
    { href: "/admin/collections/campaigns/create", ico: "campaigns", label: T.newLetter },
    { href: "/es", ico: "web", label: T.seeSite, out: true },
  ];

  return (
    <DefaultTemplate i18n={req.i18n} locale={locale} params={params} payload={payload} permissions={permissions} searchParams={searchParams} user={req.user ?? undefined} visibleEntities={visibleEntities}>
      <Gutter className="maisha-dash">
        <header className="md-head"><div><h1>{T.everything}</h1><p className="md-sub md-measure">{T.everythingIntro}</p></div></header>
        {allowed ? (
          <>
            <nav aria-label={T.shortcuts} className="md-actions">
              {shortcuts.map((s) => (
                <Link key={s.href} href={s.href} data-ico={s.ico} {...(s.out ? { target: "_blank", rel: "noreferrer" } : {})}>{s.label}</Link>
              ))}
            </nav>
            {done < steps.length ? (
              <details className="md-setup">
                <summary>
                  <span>{T.setup}, {done} {T.of} {steps.length}</span>
                  <span className="md-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label={T.stepsDone}>
                    <span style={{ width: `${(done / steps.length) * 100}%` }} />
                  </span>
                  <span className="md-sub md-next">{T.next}: {steps.find((x) => !x.done)?.label}</span>
                </summary>
                <ol className="md-steps">
                  {steps.map((s) => (
                    <li key={s.key} data-done={s.done}>
                      <span aria-hidden="true" className="md-tick">{s.done ? "✓" : ""}</span>
                      <span>
                        {s.href && !s.done ? <Link href={s.href}>{s.label}</Link> : <span>{s.label}</span>}
                        <span className="sr-only">{s.done ? ` (${T.done})` : ` (${T.todo})`}</span>
                        {!s.done ? <span className="md-note">{s.hint}</span> : null}
                      </span>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
            <section aria-label={T.all} className="md-groups">
              {groups.map((g) => {
                const entities = g.entities as unknown as Entity[];
                const main = entities.filter((e) => !SECONDARY.has(e.slug));
                const more = entities.filter((e) => SECONDARY.has(e.slug));
                return (
                  <div key={g.label} className="md-group">
                    <h2>{g.label}</h2>
                    <ul>{(main.length ? main : more).map(entityLink)}</ul>
                    {main.length && more.length ? (
                      <details><summary>{T.more}</summary><ul>{more.map(entityLink)}</ul></details>
                    ) : null}
                  </div>
                );
              })}
              <div className="md-group">
                <h2>{T.accountant}</h2>
                <ul>
                  {/* Plain links: files, not pages. */}
                  <li><a href={`/api/reports/invoices?from=${month}-01&to=${nextMonth}-01`} data-ico="invoices"><span className="md-row"><span>{T.invoicesCsv}</span></span></a></li>
                  <li><a href={`/api/reports/iva?from=${month}-01&to=${nextMonth}-01`} data-ico="tax-rates"><span className="md-row"><span>{T.vatCsv}</span></span></a></li>
                </ul>
              </div>
            </section>
          </>
        ) : null}
      </Gutter>
    </DefaultTemplate>
  );
}
