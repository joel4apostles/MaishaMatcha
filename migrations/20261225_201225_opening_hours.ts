import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."business" ALTER COLUMN "opening_time" SET DEFAULT '09:30';
  ALTER TABLE "payload"."business" ALTER COLUMN "closing_time" SET DEFAULT '19:00';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."business" ALTER COLUMN "opening_time" SET DEFAULT '08:00';
  ALTER TABLE "payload"."business" ALTER COLUMN "closing_time" SET DEFAULT '18:00';`)
}
