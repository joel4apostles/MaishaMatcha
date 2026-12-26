import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "payload"."passkeys" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"credential_id" varchar NOT NULL,
  	"public_key" varchar NOT NULL,
  	"counter" numeric DEFAULT 0 NOT NULL,
  	"transports" varchar,
  	"label" varchar NOT NULL,
  	"last_used_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."passkey_challenges" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"user_id" integer NOT NULL,
  	"challenge" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."sign_in_failures" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"kind" varchar NOT NULL,
  	"sid" varchar,
  	"place" varchar,
  	"alert" varchar,
  	"seen_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload"."passkeys" ADD CONSTRAINT "passkeys_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."passkey_challenges" ADD CONSTRAINT "passkey_challenges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."sign_in_failures" ADD CONSTRAINT "sign_in_failures_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "passkeys_user_idx" ON "payload"."passkeys" USING btree ("user_id");
  CREATE UNIQUE INDEX "passkeys_credential_id_idx" ON "payload"."passkeys" USING btree ("credential_id");
  CREATE INDEX "passkeys_updated_at_idx" ON "payload"."passkeys" USING btree ("updated_at");
  CREATE INDEX "passkeys_created_at_idx" ON "payload"."passkeys" USING btree ("created_at");
  CREATE UNIQUE INDEX "passkey_challenges_key_idx" ON "payload"."passkey_challenges" USING btree ("key");
  CREATE INDEX "passkey_challenges_user_idx" ON "payload"."passkey_challenges" USING btree ("user_id");
  CREATE INDEX "passkey_challenges_updated_at_idx" ON "payload"."passkey_challenges" USING btree ("updated_at");
  CREATE INDEX "passkey_challenges_created_at_idx" ON "payload"."passkey_challenges" USING btree ("created_at");
  CREATE INDEX "sign_in_failures_user_idx" ON "payload"."sign_in_failures" USING btree ("user_id");
  CREATE INDEX "sign_in_failures_sid_idx" ON "payload"."sign_in_failures" USING btree ("sid");
  CREATE UNIQUE INDEX "sign_in_failures_alert_idx" ON "payload"."sign_in_failures" USING btree ("alert");
  CREATE INDEX "sign_in_failures_updated_at_idx" ON "payload"."sign_in_failures" USING btree ("updated_at");
  CREATE INDEX "sign_in_failures_created_at_idx" ON "payload"."sign_in_failures" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "payload"."passkeys" CASCADE;
  DROP TABLE "payload"."passkey_challenges" CASCADE;
  DROP TABLE "payload"."sign_in_failures" CASCADE;`)
}
