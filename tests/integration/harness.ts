import { execFileSync } from "node:child_process";
import type { Payload } from "payload";
import { query, sql } from "@/cms/db";

/**
 * Shared boot for integration tests: Payload on the throwaway Postgres
 * database created by tests/setup/postgres.ts, migrated with the committed
 * migrations (exactly what production runs), then seeded.
 */
export type Staff = Record<string, unknown> & { id: number; collection: "users"; email: string };

let booted: Promise<Payload> | undefined;

export function boot(): Promise<Payload> {
  booted ??= (async () => {
    const { getPayload } = await import("payload");
    const { default: config } = await import("@payload-config");
    const { seedDatabase } = await import("@/cms/seedData");
    // Same command the vercel-build step runs in production.
    execFileSync("npx", ["payload", "migrate"], { env: process.env, stdio: "pipe" });
    const payload = await getPayload({ config });
    await seedDatabase(payload, () => {});
    return payload;
  })();
  return booted;
}

/** Find or create a staff account (files share one database). */
export async function staff(
  payload: Payload,
  email: string,
  role: "owner" | "manager" | "barista",
  name: string,
  pin?: string,
): Promise<Staff> {
  const found = await payload.find({
    collection: "users",
    overrideAccess: true,
    where: { email: { equals: email } },
    limit: 1,
  });
  const doc =
    found.docs[0] ??
    (await payload.create({
      collection: "users",
      overrideAccess: true,
      data: { email, password: "test-password-123", name, role, ...(pin ? { pin } : {}) } as never,
    }));
  // A fully signed-in back-office session: password AND authenticator code
  // (payload-totp marks it "totp"). Use passwordOnly() for one that still owes it.
  const _sid = `test-${doc.id}`;
  await query(
    payload,
    sql`insert into payload.sign_ins (sid, user_id, device_hash, label, code_at) values (${_sid}, ${doc.id}, 'test', 'Test', now())
        on conflict (sid) do update set code_at = now()`,
  );
  return { ...(doc as unknown as Record<string, unknown>), id: doc.id, email, collection: "users", _strategy: "totp", _sid };
}

/** The same account after the password only: the code is still owed. */
export const passwordOnly = (u: Staff, hasTotp = true): Staff => ({ ...u, _strategy: "local-jwt", hasTotp });

export const asUser = (u: Staff) => ({ user: u as never, overrideAccess: false });
