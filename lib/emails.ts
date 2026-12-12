import { and, asc, desc, eq, inArray, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { deletedEmailIds, emails } from "@/db/schema";
import { getAppEnv } from "@/lib/env";
import { buildEmailWhere, isTrashScope, type ListParams } from "@/lib/search";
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

const patchFields = {
  isRead: z.boolean().optional(),
  isStarred: z.boolean().optional(),
  deleted: z.boolean().optional(), // true = move to trash, false = restore
};
const hasUpdate = (p: { isRead?: boolean; isStarred?: boolean; deleted?: boolean }) =>
  p.isRead !== undefined || p.isStarred !== undefined || p.deleted !== undefined;

const idsSchema = z.array(z.string().min(1).max(500)).min(1).max(500);

export const emailPatchSchema = z.object(patchFields).strict().refine(hasUpdate, "nothing to update");

export const bulkPatchSchema = z
  .object({ ids: idsSchema, ...patchFields })
  .strict()
  .refine(hasUpdate, "nothing to update");

export const bulkDeleteSchema = z.object({ ids: idsSchema }).strict();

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
  deletedAt: emails.deletedAt,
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
  deletedAt: Date | null;
};

function toSummary(r: SummaryRow): EmailSummary {
  return {
    ...r,
    receivedAt: new Date(r.receivedAt).toISOString(),
    snippet: r.snippet ?? "",
    deletedAt: r.deletedAt ? new Date(r.deletedAt).toISOString() : null,
  };
}

function scope(): { namespace: string; timeZone: string } {
  const env = getAppEnv();
  return { namespace: env.TESTMAIL_NAMESPACE, timeZone: env.APP_TIMEZONE };
}

function namespaceCond(): SQL | undefined {
  const { namespace } = scope();
  return namespace ? eq(emails.namespace, namespace) : undefined;
}

/**
 * One page of summaries plus the total for the same filter. Live views are
 * ordered by tag, then newest first; the trash by deletion time, newest first.
 */
export async function listEmails(params: ListParams): Promise<{ emails: EmailSummary[]; total: number }> {
  const where = buildEmailWhere(params, scope());
  const offset = (params.page - 1) * PAGE_SIZE;
  const order = isTrashScope(params)
    ? [desc(emails.deletedAt), desc(emails.receivedAt), desc(emails.id)]
    : [asc(emails.tag), desc(emails.receivedAt), desc(emails.id)];
  const [rows, [{ total }]] = await Promise.all([
    db
      .select(summaryColumns)
      .from(emails)
      .where(where)
      .orderBy(...order)
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ total: sql<number>`count(*)::int` }).from(emails).where(where),
  ]);
  return { emails: rows.map(toSummary), total };
}

/** Namespace-wide sidebar counts, independent of any filter. Trashed emails count only in trash. */
export async function getViewCounts(): Promise<ViewCounts> {
  const live = sql`${emails.deletedAt} is null`;
  const [row] = await db
    .select({
      all: sql<number>`(count(*) filter (where ${live}))::int`,
      unread: sql<number>`(count(*) filter (where ${live} and ${emails.isRead} = false))::int`,
      starred: sql<number>`(count(*) filter (where ${live} and ${emails.isStarred} = true))::int`,
      trash: sql<number>`(count(*) filter (where ${emails.deletedAt} is not null))::int`,
    })
    .from(emails)
    .where(namespaceCond());
  return row ?? { all: 0, unread: 0, starred: 0, trash: 0 };
}

export function trashRetentionDays(): number {
  return getAppEnv().TRASH_RETENTION_DAYS;
}

function isExpired(receivedAt: Date, stored: unknown): boolean {
  if (stored === true) return true;
  const days = getAppEnv().TESTMAIL_RETENTION_DAYS;
  if (!days) return false;
  return Date.now() - receivedAt.getTime() > days * 86_400_000;
}

/** Full email, or null. Trashed emails are returned too. Marks it read first when markRead is true. */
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
  const set: Partial<{ isRead: boolean; isStarred: boolean; readAt: SQL | null; deletedAt: SQL | null }> = {};
  if (p.isRead !== undefined) {
    set.isRead = p.isRead;
    // Keep the first read time when re-marking read; clear it when marking unread.
    set.readAt = p.isRead ? sql`coalesce(${emails.readAt}, now())` : null;
  }
  if (p.isStarred !== undefined) set.isStarred = p.isStarred;
  if (p.deleted !== undefined) {
    // Keep the first trash time if it is trashed again; restoring clears it.
    set.deletedAt = p.deleted ? sql`coalesce(${emails.deletedAt}, now())` : null;
  }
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

/** Tags of live (not trashed) emails with their counts. */
export async function listTags(): Promise<TagsResponse> {
  const rows = await db
    .select({
      tag: emails.tag,
      count: sql<number>`count(*)::int`,
      unread: sql<number>`(count(*) filter (where ${emails.isRead} = false))::int`,
    })
    .from(emails)
    .where(and(namespaceCond(), isNull(emails.deletedAt)))
    .groupBy(emails.tag)
    .orderBy(asc(emails.tag));
  return { namespace: scope().namespace, domain: TESTMAIL_DOMAIN, tags: rows };
}

// ---------------------------------------------------------------------------
// Permanent delete (trash only)
// ---------------------------------------------------------------------------

/**
 * Delete forever every trashed email matching `where` (always limited to the
 * trash and the namespace), and record a tombstone for each in the same
 * transaction, so sync never re-imports them. Returns the deleted ids.
 */
export async function purgeTrashed(where: SQL | undefined): Promise<string[]> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .delete(emails)
      .where(and(isNotNull(emails.deletedAt), namespaceCond(), where))
      .returning({ id: emails.id });
    const ids = rows.map((r) => r.id);
    for (let i = 0; i < ids.length; i += 500) {
      await tx
        .insert(deletedEmailIds)
        .values(ids.slice(i, i + 500).map((id) => ({ id })))
        .onConflictDoNothing({ target: deletedEmailIds.id });
    }
    return ids;
  });
}

/**
 * Delete one email forever. "missing" if it does not exist, "not_in_trash"
 * if it is still live (move it to trash first).
 */
export async function deleteEmailForever(id: string): Promise<"deleted" | "missing" | "not_in_trash"> {
  const deleted = await purgeTrashed(eq(emails.id, id));
  if (deleted.length > 0) return "deleted";
  const [row] = await db
    .select({ id: emails.id })
    .from(emails)
    .where(and(eq(emails.id, id), namespaceCond()))
    .limit(1);
  return row ? "not_in_trash" : "missing";
}

/** Delete forever the given ids that are in trash. Others are skipped. Returns how many were deleted. */
export async function bulkDeleteForever(ids: string[]): Promise<number> {
  return (await purgeTrashed(inArray(emails.id, [...new Set(ids)]))).length;
}

/** Delete every trashed email forever. */
export async function emptyTrash(): Promise<number> {
  return (await purgeTrashed(undefined)).length;
}
