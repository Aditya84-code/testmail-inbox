CREATE TABLE "deleted_email_ids" (
	"id" text PRIMARY KEY NOT NULL,
	"deleted_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "emails" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "emails_trash_idx" ON "emails" USING btree ("deleted_at" DESC NULLS LAST) WHERE "emails"."deleted_at" is not null;