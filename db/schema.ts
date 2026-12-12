import { sql, type SQL } from "drizzle-orm";
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { Address, Attachment } from "@/lib/types";

const tsvector = customType<{ data: string }>({
  dataType: () => "tsvector",
});

export const emails = pgTable(
  "emails",
  {
    id: text("id").primaryKey(), // testmail's email id
    namespace: text("namespace").notNull(),
    tag: text("tag").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    fromName: text("from_name"),
    fromAddress: text("from_address").notNull().default(""),
    toAddresses: jsonb("to_addresses").$type<Address[]>().notNull().default([]),
    ccAddresses: jsonb("cc_addresses").$type<Address[]>().notNull().default([]),
    subject: text("subject").notNull().default(""),
    textBody: text("text_body"),
    htmlBody: text("html_body"),
    attachments: jsonb("attachments").$type<Attachment[]>().notNull().default([]),
    hasAttachments: boolean("has_attachments").notNull().default(false),
    isRead: boolean("is_read").notNull().default(false),
    isStarred: boolean("is_starred").notNull().default(false),
    readAt: timestamp("read_at", { withTimezone: true }),
    search: tsvector("search").generatedAlwaysAs(
      (): SQL =>
        sql`setweight(to_tsvector('english', coalesce(subject, '')), 'A') || setweight(to_tsvector('simple', coalesce(from_name, '') || ' ' || coalesce(from_address, '')), 'B') || setweight(to_tsvector('english', coalesce(text_body, '')), 'C')`,
    ),
    raw: jsonb("raw"), // full original testmail JSON
    syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
    /** Set when the email is moved to trash; null while it is live. */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    index("emails_tag_idx").on(t.tag),
    index("emails_received_at_idx").on(t.receivedAt.desc()),
    index("emails_search_idx").using("gin", t.search),
    index("emails_from_address_trgm_idx").using("gin", sql`${t.fromAddress} gin_trgm_ops`),
    index("emails_from_name_trgm_idx").using("gin", sql`${t.fromName} gin_trgm_ops`),
    index("emails_subject_trgm_idx").using("gin", sql`${t.subject} gin_trgm_ops`),
    index("emails_unread_idx").on(t.receivedAt.desc()).where(sql`${t.isRead} = false`),
    index("emails_starred_idx").on(t.receivedAt.desc()).where(sql`${t.isStarred} = true`),
    // Trash view (ordered by deleted_at desc) and the trash retention purge.
    index("emails_trash_idx").on(t.deletedAt.desc()).where(sql`${t.deletedAt} is not null`),
  ],
);

/**
 * Ids deleted forever. Sync skips them, so a resync or `npm run sync:backfill`
 * never brings a permanently deleted email back.
 */
export const deletedEmailIds = pgTable("deleted_email_ids", {
  id: text("id").primaryKey(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }).defaultNow(),
});

export const syncState = pgTable("sync_state", {
  id: integer("id").primaryKey().default(1), // single row
  lastReceivedAt: timestamp("last_received_at", { withTimezone: true }),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  lastError: text("last_error"),
});

export type EmailRow = typeof emails.$inferSelect;
export type NewEmailRow = typeof emails.$inferInsert;
