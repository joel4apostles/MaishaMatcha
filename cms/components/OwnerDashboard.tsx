import type { Payload, Where } from "payload";
import Image from "next/image";
import Link from "next/link";
import { Gutter } from "@payloadcms/ui";
import { inventoryAlerts } from "@/lib/inventory";
import { pendingBoxes } from "@/lib/premium";
import { drinkPhoto } from "@/lib/drinkPhoto";
import { openAlerts } from "@/lib/auth/alerts";
import { verifiedBackOffice } from "@/lib/auth/roles";
import { backupCodesLeft, openSessions, type SessionUser } from "@/lib/auth/sessions";
import { today } from "@/lib/reports";
import { DASH, hourBars, openState } from "@/lib/dashboard";

/**
 * "Hoy", the admin home (approved mock, 2026-12-25): the day on the matcha
 * band with its three figures, what is being prepared, what needs the owner,
 * the drinks people are ordering, and the day hour by hour. Everything that
 * is not about today lives in EverythingView. Server component.
 */

/** Now, and the same moment a week ago (server render, per request). */
const clock = () => ({ now: new Date(), weekAgo: new Date(Date.now() - 7 * 86400000) });
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const first = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

type Pending = { key: string; text: string; note?: string; href: string };
type Line = { name: string; quantity: number; modifiers?: unknown };
const optionsOf = (l: Line) => ((l.modifiers as { label?: string }[] | null) ?? []).map((m) => m.label ?? "").filter(Boolean);
const lineText = (l: Line) => [l.quantity > 1 ? `${l.quantity} ${l.name}` : l.name, ...optionsOf(l).map(lower)].join(", ");

export async function OwnerDashboardView({ payload, i18n, user }: { payload: Payload; i18n?: { language?: string }; user?: Parameters<typeof verifiedBackOffice>[0] }) {
  const lang: "es" | "en" = i18n?.language === "en" ? "en" : "es";
  // Figures only for a session that entered its authenticator code; a
  // password-only session is on its way to the code screen (review 2026-11-09).
  if (!verifiedBackOffice(user, "owner", "manager")) return <Gutter><div className="maisha-dash" /></Gutter>;
  const me = user as unknown as SessionUser;
  const T = DASH[lang];
  const tag = lang === "en" ? "en-GB" : "es-ES";
  const TZ = { timeZone: "Europe/Madrid" } as const;
  const euro = (cents: number) => new Intl.NumberFormat(tag, { style: "currency", currency: "EUR" }).format(cents / 100);
  const time = (iso: string) => new Date(iso).toLocaleTimeString(tag, { ...TZ, hour: "2-digit", minute: "2-digit" });
  const { now, weekAgo } = clock();
  const soonWhere: Where = { and: [{ startsAt: { greater_than: now.toISOString() } }, { capacity: { exists: true } }] };

  const [business, t, before, preparing, refundFlags, draftLetters, soon, boxes, sessions, codesLeft, attacks] = await Promise.all([
    payload.findGlobal({ slug: "business", overrideAccess: true, depth: 0 }),
    today(payload),
    today(payload, weekAgo),
    payload.find({
      collection: "orders", overrideAccess: true, depth: 0, limit: 6, sort: "createdAt",
      where: { and: [{ kind: { equals: "sale" } }, { status: { in: ["received", "preparing"] } }, { or: [{ payOnline: { not_equals: true } }, { paymentStatus: { equals: "paid" } }] }] },
    }),
    payload.count({ collection: "orders", overrideAccess: true, where: { and: [{ note: { like: "DEVOLVER" } }, { paymentStatus: { equals: "paid" } }] } }),
    payload.count({ collection: "campaigns", overrideAccess: true, where: { status: { equals: "draft" } } }),
    payload.find({ collection: "events", overrideAccess: true, depth: 0, limit: 20, locale: lang, where: soonWhere }),
    pendingBoxes(payload).catch(() => ({ pickup: [], shipping: [] })),
    openSessions(payload, me),
    backupCodesLeft(payload, me.id),
    openAlerts(payload, me.id),
  ]);
  const alerts = await inventoryAlerts(payload, business.targetMarginPercent ?? 65);

  // Upcoming events with seats: say so when 80% or more are booked.
  const booked = soon.docs.length
    ? await payload.find({ collection: "rsvps", overrideAccess: true, depth: 0, limit: 5000, where: { and: [{ event: { in: soon.docs.map((e) => e.id) } }, { status: { equals: "going" } }] } })
    : { docs: [] as { event: unknown; seats: number }[] };
  const taken = new Map<number, number>();
  for (const r of booked.docs) {
    const id = typeof r.event === "object" && r.event ? (r.event as { id: number }).id : (r.event as number);
    taken.set(id, (taken.get(id) ?? 0) + r.seats);
  }
  const filling = soon.docs.filter((e) => e.capacity && (taken.get(e.id) ?? 0) / e.capacity >= 0.8);
  const strangers = sessions.filter((s) => s.newDevice && !s.current);

  const pending: Pending[] = [
    // One line per kind, the serious one first; Seguridad lists them all.
    ...(attacks.some((a) => a.kind === "code") ? [{ key: "known", text: T.known, href: "/admin/seguridad" }] : []),
    ...(attacks.some((a) => a.kind === "password") ? [{ key: "guessing", text: T.guessing, href: "/admin/seguridad" }] : []),
    ...strangers.map((s) => ({ key: `new-${s.id}`, text: T.newDevice([s.label, s.place].filter(Boolean).join(", ")), href: "/admin/seguridad" })),
    ...(refundFlags.totalDocs ? [{ key: "refund", text: T.refundFlags(refundFlags.totalDocs), href: "/admin/collections/orders" }] : []),
    ...(boxes.shipping.length ? [{ key: "box-ship", text: T.boxesShip(boxes.shipping.length), href: "/admin/cajas" }] : []),
    ...(boxes.pickup.length ? [{ key: "box-pickup", text: T.boxesPickup(boxes.pickup.length), href: "/admin/cajas" }] : []),
    ...alerts.lowStock.map((a) => ({ key: `low-${a.id}`, text: `${T.low}: ${a.name}`, note: `${a.stock} ${a.unit}`, href: `/admin/collections/inventory-items/${a.id}` })),
    ...alerts.draftOrders.map((d) => ({ key: `po-${d.id}`, text: T.po(String(d.label), d.supplier), note: euro(d.totalCents), href: `/admin/collections/purchase-orders/${d.id}` })),
    ...filling.map((e) => ({ key: `ev-${e.id}`, text: T.filling(e.title, taken.get(e.id) ?? 0, e.capacity as number), href: `/admin/collections/events/${e.id}` })),
    ...alerts.expiring.map((b) => ({ key: `exp-${b.id}`, text: `${T.expiring}: ${b.name}`, note: b.expiresOn ? new Date(b.expiresOn).toLocaleDateString(tag, { day: "numeric", month: "long" }) : undefined, href: "/admin/collections/batches" })),
    ...alerts.lowMargin.map((m) => ({ key: `mar-${m.id}`, text: `${T.margin}: ${m.name}`, note: `${m.marginPercent} %`, href: "/admin/collections/recipe-lines" })),
    ...(draftLetters.totalDocs ? [{ key: "letters", text: T.letters(draftLetters.totalDocs), href: "/admin/collections/campaigns" }] : []),
    ...(codesLeft === 0 ? [{ key: "codes", text: T.noCodes, href: "/admin/seguridad" }] : []),
  ];

  const day = first(now.toLocaleDateString(tag, { ...TZ, weekday: "long", day: "numeric", month: "long" }));
  const lastDay = fill(T.weekday, { day: weekAgo.toLocaleDateString(tag, { ...TZ, weekday: "long" }) });
  const open = openState(business, now);
  const names = t.onShift.map((s) => s.name).filter(Boolean).join(", ");
  const status = [
    fill({ open: T.openUntil, before: T.opensAt, after: T.closedNow, closed: T.closedToday }[open.state], { t: open.time }),
    names ? fill(T.atBar, { names }) : "",
  ].filter(Boolean).join(" ");
  const hourNow = Number(now.toLocaleString("en-GB", { ...TZ, hour: "2-digit", hourCycle: "h23" }));
  const bars = hourBars(t.byHour, business.openingTime ?? undefined, business.closingTime ?? undefined, hourNow);
  const channel = (o: { channel: string; table?: number | null }) => (o.channel === "table" && o.table ? fill(T.tableN, { n: o.table }) : (T.channel[o.channel] ?? o.channel));

  return (
    <Gutter className="maisha-dash md-today">
      <div className="md-band">
        <h1>{day}</h1>
        <p className="md-status">{status}</p>
        <a href="/pos" className="md-till" data-ico="pos" target="_blank" rel="noreferrer">{T.openBar}</a>
        <dl className="md-kpis">
          {[
            [T.salesOf, euro(t.salesCents), euro(before.salesCents)],
            [T.orders, String(t.orders), String(before.orders)],
            [T.avg, euro(t.averageTicketCents), euro(before.averageTicketCents)],
          ].map(([name, value, was]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd className="md-big">{value}</dd>
              <dd className="md-was">{lastDay}, {was}</dd>
            </div>
          ))}
        </dl>
        <p className="md-line">{fill(T.line, { orders: t.orders, avg: euro(t.averageTicketCents) })} {lastDay}, {euro(before.salesCents)}.{t.refundsCents ? ` ${T.refunds} ${euro(t.refundsCents)}.` : ""}</p>
      </div>

      <div className="md-two">
        <div>
          <section aria-labelledby="md-prep">
            <h2 id="md-prep" className="md-h2"><span>{T.preparing}</span><span>{preparing.totalDocs}</span></h2>
            {preparing.docs.length ? (
              <ul className="md-rows">
                {preparing.docs.map((o) => (
                  <li key={o.id}>
                    <Link href={`/admin/collections/orders/${o.id}`}>
                      <span className="md-num">{o.label}</span>
                      <span className="md-rowtext">
                        <span>{(o.lines ?? []).map((l) => lineText(l as Line)).join(" + ") || o.customerName}</span>
                        <span className="md-note">{[channel(o), time(o.createdAt), o.customerName].filter(Boolean).join(", ")}</span>
                      </span>
                      <span className="md-price">{euro(o.totalCents)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="md-para">{T.nothingPreparing}</p>}
          </section>

          <section aria-labelledby="md-pending">
            <h2 id="md-pending" className="md-h2"><span>{T.pending}</span><span>{pending.length}</span></h2>
            {pending.length ? (
              <ul className="md-rows">
                {pending.map((p) => (
                  <li key={p.key}>
                    <Link href={p.href} className="md-go">
                      <span className="md-rowtext"><span>{p.text}</span>{p.note ? <span className="md-note">{p.note}</span> : null}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="md-para">{T.nothing}</p>}
          </section>
        </div>

        <div>
          <section aria-labelledby="md-top">
            <h2 id="md-top" className="md-h2"><span>{T.top}</span></h2>
            {t.topDrinks.length ? (
              <ul className="md-cups">
                {t.topDrinks.map((d, i) => {
                  const shot = drinkPhoto(d.name, d.options.map((o) => o.key));
                  return (
                    <li key={i}>
                      {/* A drink we have no photograph of keeps its place, plainly. */}
                      {shot ? <Image src={shot.photo} alt="" sizes="(max-width: 900px) 33vw, 180px" /> : <span className="md-nophoto" aria-hidden="true">茶</span>}
                      <span className="md-cupname">{[d.name, ...d.options.slice(0, 1).map((o) => lower(o.label)), ...d.options.filter((o) => o.key.startsWith("extra.")).slice(0, 1).map((o) => lower(o.label))].join(", ")}</span>
                      <span className="md-cupn">{d.quantity}</span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="md-para">{T.noSales}</p>}
          </section>

          <section aria-labelledby="md-hours">
            <h2 id="md-hours" className="md-h2"><span>{T.byHour}</span>{open.state === "open" ? <span className="md-small">{T.inProgress}</span> : null}</h2>
            <ol className="md-hours" style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}>
              {bars.map((b) => (
                <li key={b.hour} data-peak={b.peak || undefined} data-future={b.future || undefined}>
                  <span className="sr-only">{b.hour}:00, {euro(b.cents)}</span>
                  <span aria-hidden="true" className="md-bar" title={`${b.hour}:00 · ${euro(b.cents)}`}><span style={{ height: `${b.percent}%` }} /></span>
                  <span aria-hidden="true" className="md-hour">{b.hour}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </Gutter>
  );
}
