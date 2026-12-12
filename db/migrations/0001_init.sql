CREATE TABLE "emails" (
	"id" text PRIMARY KEY NOT NULL,
	"namespace" text NOT NULL,
	"tag" text NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"from_name" text,
	"from_address" text DEFAULT '' NOT NULL,
	"to_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"cc_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"text_body" text,
	"html_body" text,
	"attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"has_attachments" boolean DEFAULT false NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"is_starred" boolean DEFAULT false NOT NULL,
	"read_at" timestamp with time zone,
	"search" "tsvector" GENERATED ALWAYS AS (setweight(to_tsvector('english', coalesce(subject, '')), 'A') || setweight(to_tsvector('simple', coalesce(from_name, '') || ' ' || coalesce(from_address, '')), 'B') || setweight(to_tsvector('english', coalesce(text_body, '')), 'C')) STORED,
	"raw" jsonb,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_state" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"last_received_at" timestamp with time zone,
	"last_run_at" timestamp with time zone,
	"last_error" text
);
--> statement-breakpoint
CREATE INDEX "emails_tag_idx" ON "emails" USING btree ("tag");--> statement-breakpoint
CREATE INDEX "emails_received_at_idx" ON "emails" USING btree ("received_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "emails_search_idx" ON "emails" USING gin ("search");--> statement-breakpoint
CREATE INDEX "emails_from_address_trgm_idx" ON "emails" USING gin ("from_address" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "emails_from_name_trgm_idx" ON "emails" USING gin ("from_name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "emails_subject_trgm_idx" ON "emails" USING gin ("subject" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "emails_unread_idx" ON "emails" USING btree ("received_at" DESC NULLS LAST) WHERE "emails"."is_read" = false;--> statement-breakpoint
CREATE INDEX "emails_starred_idx" ON "emails" USING btree ("received_at" DESC NULLS LAST) WHERE "emails"."is_starred" = true;