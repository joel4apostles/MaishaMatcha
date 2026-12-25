import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "payload"."sign_ins" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"sid" varchar NOT NULL,
  	"user_id" integer NOT NULL,
  	"device_hash" varchar NOT NULL,
  	"label" varchar,
  	"place" varchar,
  	"new_device" boolean DEFAULT false,
  	"code_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."backup_codes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"code_hash" varchar NOT NULL,
  	"used_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload"."sign_ins" ADD CONSTRAINT "sign_ins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."backup_codes" ADD CONSTRAINT "backup_codes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "sign_ins_sid_idx" ON "payload"."sign_ins" USING btree ("sid");
  CREATE INDEX "sign_ins_user_idx" ON "payload"."sign_ins" USING btree ("user_id");
  CREATE INDEX "sign_ins_device_hash_idx" ON "payload"."sign_ins" USING btree ("device_hash");
  CREATE INDEX "sign_ins_updated_at_idx" ON "payload"."sign_ins" USING btree ("updated_at");
  CREATE INDEX "sign_ins_created_at_idx" ON "payload"."sign_ins" USING btree ("created_at");
  CREATE INDEX "backup_codes_user_idx" ON "payload"."backup_codes" USING btree ("user_id");
  CREATE INDEX "backup_codes_code_hash_idx" ON "payload"."backup_codes" USING btree ("code_hash");
  CREATE INDEX "backup_codes_updated_at_idx" ON "payload"."backup_codes" USING btree ("updated_at");
  CREATE INDEX "backup_codes_created_at_idx" ON "payload"."backup_codes" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "payload"."sign_ins" CASCADE;
  DROP TABLE "payload"."backup_codes" CASCADE;`)
}
