import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { emails } from "@/db/schema";
import { getAppEnv } from "@/lib/env";
import { buildEmailWhere, type ListParams } from "@/lib/search";
import {
  PAGE_SIZE,
  TESTMAIL_DOMAIN,
  type Attachment,
  type EmailDetail,
  type EmailSummary,
  type TagsResponse,
  type ViewCounts,
} from "@/lib/types";

// Database queries behind /api/emails and /api/tags. Never selects bodies or raw for lists.

export const emailPatchSchema = z
  .object({ isRead: z.boolean().optional(), isStarred: z.boolean().optional() })
  .strict()
  .refine((p) => p.isRead !== undefined || p.isStarred !== undefined, "nothing to update");

export const bulkPatchSchema = z
  .object({
    ids: z.array(z.string().min(1).max(500)).min(1).max(500),
    isRead: z.boolean().optional(),
    isStarred: z.boolean().optional(),
  })
  .strict()
  .refine((p) => p.isRead !== undefined || p.isStarred !== undefined, "nothing to update");

export type EmailPatchInput = z.infer<typeof emailPatchSchema>;

const summaryColumns = {
  id: emails.id,
  tag: emails.tag,
  receivedAt: emails.receivedAt,
  fromName: emails.fromName,
  fromAddress: emails.fromAddress,
  subject: emails.subject,
  snippet: sql<string>`btrim(left(regexp_replace(coalesce(${emails.textBody}, ''), '\\s+', ' ', 'g'), 140))`,
  hasAttachments: emails.hasAttachments,
  isRead: emails.isRead,
  isStarred: emails.isStarred,
};

type SummaryRow = {
  id: string;
  tag: string;
  receivedAt: Date;
  fromName: string | null;
  fromAddress: string;
  subject: string;
  snippet: string;
  hasAttachments: boolean;
  isRead: boolean;
  isStarred: boolean;
};

function toSummary(r: SummaryRow): EmailSummary {
  return { ...r, receivedAt: new Date(r.receivedAt).toISOString(), snippet: r.snippet ?? "" };
}

function scope(): { namespace: string; timeZone: string } {
  const env = getAppEnv();
  return { namespace: env.TESTMAIL_NAMESPACE, timeZone: env.APP_TIMEZONE };
}

function namespaceCond(): SQL | undefined {
  const { namespace } = scope();
  return namespace ? eq(emails.namespace, namespace) : undefined;
}

/** One page of summaries plus the total for the same filter. */
export async function listEmails(params: ListParams): Promise<{ emails: EmailSummary[]; total: number }> {
  const where = buildEmailWhere(params, scope());
  const offset = (params.page - 1) * PAGE_SIZE;
  const [rows, [{ total }]] = await Promise.all([
    db
      .select(summaryColumns)
      .from(emails)
      .where(where)
      .orderBy(desc(emails.receivedAt), desc(emails.id))
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ total: sql<number>`count(*)::int` }).from(emails).where(where),
  ]);
  return { emails: rows.map(toSummary), total };
}

/** Namespace-wide sidebar counts, independent of any filter. */
export async function getViewCounts(): Promise<ViewCounts> {
  const [row] = await db
    .select({
      all: sql<number>`count(*)::int`,
      unread: sql<number>`(count(*) filter (where ${emails.isRead} = false))::int`,
      starred: sql<number>`(count(*) filter (where ${emails.isStarred} = true))::int`,
    })
    .from(emails)
    .where(namespaceCond());
  return row ?? { all: 0, unread: 0, starred: 0 };
}

function isExpired(receivedAt: Date, stored: unknown): boolean {
  if (stored === true) return true;
  const days = getAppEnv().TESTMAIL_RETENTION_DAYS;
  if (!days) return false;
  return Date.now() - receivedAt.getTime() > days * 86_400_000;
}

/** Full email, or null. Marks it read first when markRead is true. */
export async function getEmailDetail(id: string, opts: { markRead: boolean }): Promise<EmailDetail | null> {
  const where = and(eq(emails.id, id), namespaceCond());
  const [row] = await db
    .select({
      ...summaryColumns,
      toAddresses: emails.toAddresses,
      ccAddresses: emails.ccAddresses,
      textBody: emails.textBody,
      htmlBody: emails.htmlBody,
      attachments: emails.attachments,
      readAt: emails.readAt,
    })
    .from(emails)
    .where(where)
    .limit(1);
  if (!row) return null;

  let { isRead, readAt } = row;
  if (opts.markRead && !isRead) {
    const [updated] = await db
      .update(emails)
      .set({ isRead: true, readAt: sql`now()` })
      .where(and(where, eq(emails.isRead, false)))
      .returning({ readAt: emails.readAt });
    isRead = true;
    readAt = updated?.readAt ?? new Date();
  }

  const receivedAt = new Date(row.receivedAt);
  const attachments: Attachment[] = (Array.isArray(row.attachments) ? row.attachments : []).map((a) => ({
    filename: a?.filename ?? "attachment",
    contentType: a?.contentType ?? null,
    size: typeof a?.size === "number" ? a.size : null,
    downloadUrl: a?.downloadUrl ?? null,
    expired: isExpired(receivedAt, a?.expired),
  }));

  return {
    ...toSummary({ ...row, isRead }),
    to: row.toAddresses ?? [],
    cc: row.ccAddresses ?? [],
    textBody: row.textBody,
    htmlBody: row.htmlBody,
    attachments,
    readAt: readAt ? new Date(readAt).toISOString() : null,
  };
}

function patchSet(p: EmailPatchInput) {
  const set: Partial<{ isRead: boolean; isStarred: boolean; readAt: SQL | null }> = {};
  if (p.isRead !== undefined) {
    set.isRead = p.isRead;
    // Keep the first read time when re-marking read; clear it when marking unread.
    set.readAt = p.isRead ? sql`coalesce(${emails.readAt}, now())` : null;
  }
  if (p.isStarred !== undefined) set.isStarred = p.isStarred;
  return set;
}

/** Update one email. Returns its summary, or null if missing. */
export async function patchEmail(id: string, patch: EmailPatchInput): Promise<EmailSummary | null> {
  const [row] = await db
    .update(emails)
    .set(patchSet(patch))
    .where(and(eq(emails.id, id), namespaceCond()))
    .returning(summaryColumns);
  return row ? toSummary(row) : null;
}

/** Update many emails. Returns how many rows changed. */
export async function bulkPatchEmails(input: z.infer<typeof bulkPatchSchema>): Promise<number> {
  const { ids, ...patch } = input;
  const rows = await db
    .update(emails)
    .set(patchSet(patch))
    .where(and(inArray(emails.id, [...new Set(ids)]), namespaceCond()))
    .returning({ id: emails.id });
  return rows.length;
}

export async function listTags(): Promise<TagsResponse> {
  const rows = await db
    .select({
      tag: emails.tag,
      count: sql<number>`count(*)::int`,
      unread: sql<number>`(count(*) filter (where ${emails.isRead} = false))::int`,
    })
    .from(emails)
    .where(namespaceCond())
    .groupBy(emails.tag)
    .orderBy(asc(emails.tag));
  return { namespace: scope().namespace, domain: TESTMAIL_DOMAIN, tags: rows };
}
