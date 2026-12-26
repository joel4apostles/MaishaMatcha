import { after } from "next/server";
import type { Payload } from "payload";
import { query, sql } from "@/cms/db";
import { writeAudit } from "@/cms/audit";
import { notify, type SessionUser } from "./sessions";

/**
 * The attack alert. Every failed sign-in on a real back-office account leaves
 * a row; enough of them raise one alert per person, kind and day:
 *  - password: someone is guessing (5 in an hour, or 10 in a day, slowly);
 *  - code: someone HAS the password and fails the second step (3 in a day).
 * A person who mistypes and then gets in, in that same session, does not
 * count (recordCode). City only, never the address.
 */
export type FailureKind = "password" | "code";
const RULE: Record<FailureKind, { inHour: number; inDay: number }> = { password: { inHour: 5, inDay: 10 }, code: { inHour: 3, inDay: 3 } };

/** After the answer has gone out, so an email never keeps the sign-in waiting. */
async function later(run: () => Promise<unknown>) {
  const safe = () => run().catch((err: unknown) => console.error("[seguridad] alert not passed on", err));
  try {
    after(safe);
  } catch {
    await safe(); // Outside a request (scripts, tests).
  }
}

export async function failedSignIn(payload: Payload, user: SessionUser, kind: FailureKind, place: string | null): Promise<void> {
  const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
  const key = `${user.id}:${kind}:${day}`;
  // Already said today: nothing to add, and nobody can fill the table.
  if ((await query(payload, sql`select 1 as ok from payload.sign_in_failures where alert = ${key}`)).length) return;
  const sid = kind === "code" ? (user._sid ?? null) : null;
  await query(payload, sql`delete from payload.sign_in_failures where created_at < now() - interval '30 days'`);
  await query(payload, sql`insert into payload.sign_in_failures (user_id, kind, sid, place) values (${user.id}, ${kind}, ${sid}, ${place})`);
  const [row] = await query(
    payload,
    sql`select count(*)::int as in_day, (count(*) filter (where created_at > now() - interval '1 hour'))::int as in_hour from payload.sign_in_failures
        where user_id = ${user.id} and kind = ${kind} and alert is null and created_at > now() - interval '24 hours'`,
  );
  if (Number(row?.in_hour) < RULE[kind].inHour && Number(row?.in_day) < RULE[kind].inDay) return;
  const raised = await query(
    payload,
    sql`insert into payload.sign_in_failures (user_id, kind, place, alert) values (${user.id}, ${kind}, ${place}, ${key})
        on conflict (alert) do nothing returning id`,
  );
  if (!raised.length) return;
  const alert = kind === "password" ? "guessing" : "password-known";
  await later(() => writeAudit({ payload }, { action: "staff.attack-alert", entity: "users", entityId: user.id, reason: [alert, place].filter(Boolean).join(" · ") }));
  await later(() => notify(user, alert, place ?? ""));
}

/** A wrong password typed at /admin/login. Unknown and bar-only accounts leave nothing. */
export async function failedPassword(payload: Payload, email: unknown, place: string | null): Promise<void> {
  // Trimmed first, as Payload does, or padding would hide the try.
  const address = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!address || address.length > 254) return;
  const [u] = await query(
    payload,
    sql`select id, email, name from payload.users where email = ${address} and active is not false and role in ('owner', 'manager')`,
  );
  if (u) await failedSignIn(payload, { id: Number(u.id), email: String(u.email), name: String(u.name) }, "password", place);
}

export type AttackAlert = { id: number; kind: FailureKind; at: string; place: string | null };
/** Alerts this person has not yet marked as seen. */
export async function openAlerts(payload: Payload, userId: number): Promise<AttackAlert[]> {
  const rows = await query(
    payload,
    sql`select id, kind, place, created_at from payload.sign_in_failures
        where user_id = ${userId} and alert is not null and seen_at is null order by created_at desc limit 20`,
  );
  return rows.map((r) => ({ id: Number(r.id), kind: r.kind === "code" ? "code" : "password", place: (r.place as string) ?? null, at: new Date(r.created_at as string).toISOString() }));
}

/** Only the ones that were on the screen: a newer one stays. */
export const alertsSeen = (payload: Payload, userId: number, upTo: number) =>
  query(payload, sql`update payload.sign_in_failures set seen_at = now() where user_id = ${userId} and alert is not null and seen_at is null and id <= ${upTo}`);
