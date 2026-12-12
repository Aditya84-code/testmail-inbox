// Shared API contract between the UI (components/, app/(mail)) and the server
// (app/api/*). Both sides import from here. Change it only on purpose, and
// update both sides together.

export type Address = { name: string | null; address: string };

export type Attachment = {
  filename: string;
  contentType: string | null;
  size: number | null; // bytes
  downloadUrl: string | null;
  expired: boolean; // true when the email is older than testmail's retention
};

/** One row in the email list. Dates are ISO strings. */
export type EmailSummary = {
  id: string;
  tag: string;
  receivedAt: string;
  fromName: string | null;
  fromAddress: string;
  subject: string;
  snippet: string; // first ~140 chars of the text body, whitespace collapsed
  hasAttachments: boolean;
  isRead: boolean;
  isStarred: boolean;
  deletedAt: string | null; // when it was moved to trash; null while live
};

/** One email for the reading pane. */
export type EmailDetail = EmailSummary & {
  to: Address[];
  cc: Address[];
  textBody: string | null;
  htmlBody: string | null; // raw; the client sanitises with DOMPurify before rendering
  attachments: Attachment[];
  readAt: string | null;
};

export type SyncStatus = {
  lastRunAt: string | null;
  lastReceivedAt: string | null;
  lastError: string | null;
  newCount: number; // emails added by the sync that ran during this request (0 if skipped)
};

/** Sidebar counts. all/unread/starred never include trashed emails; trash counts only those. */
export type ViewCounts = { all: number; unread: number; starred: number; trash: number };

/**
 * GET /api/emails
 * Every view except "trash" leaves trashed emails out. "trash" (or in:trash in q)
 * lists only trashed emails, newest deletion first.
 * Query params (all optional):
 *   view        "all" | "unread" | "starred" | "trash"   (default "all")
 *   tag         string                                   exact tag
 *   q           string   free text; also accepts inline filters parsed on the server:
 *               is:unread is:read is:starred has:attachment tag:NAME in:trash
 *               after:YYYY-MM-DD before:YYYY-MM-DD, "exact phrase", -exclude, or
 *   range       "today" | "7d" | "30d"
 *   from, to    YYYY-MM-DD (custom date range, inclusive)
 *   attachments "1"
 *   page        1-based, 50 per page
 *   sync        "0" to skip the incremental sync that runs before the query
 */
export type EmailListResponse = {
  emails: EmailSummary[];
  total: number;
  page: number;
  pageSize: number;
  counts: ViewCounts;
  sync: SyncStatus;
  /** Trashed emails are deleted forever after this many days (TRASH_RETENTION_DAYS). */
  trashRetentionDays: number;
};

/**
 * GET /api/emails/:id → EmailDetail, trashed or not (deletedAt says which).
 * Also marks it read unless ?markRead=0.
 */
export type EmailDetailResponse = EmailDetail;

/**
 * PATCH /api/emails/:id body → EmailSummary.
 * deleted: true moves the email to trash, false restores it.
 */
export type EmailPatch = { isRead?: boolean; isStarred?: boolean; deleted?: boolean };

/** PATCH /api/emails/bulk body → BulkPatchResponse */
export type BulkPatch = EmailPatch & { ids: string[] };
export type BulkPatchResponse = { updated: number };

/**
 * Permanent deletes. Each removes the rows and records tombstones so sync never
 * re-imports them. Only emails already in trash are deleted.
 *   DELETE /api/emails/:id                 → DeleteResponse (404 missing, 409 not in trash)
 *   POST   /api/emails/bulk-delete { ids } → DeleteResponse (ids not in trash are skipped)
 *   POST   /api/trash/empty                → DeleteResponse
 */
export type BulkDelete = { ids: string[] };
export type DeleteResponse = { deleted: number };

/** GET /api/tags */
export type TagCount = { tag: string; count: number; unread: number };
export type TagsResponse = {
  namespace: string;
  domain: string; // "inbox.testmail.app"
  tags: TagCount[];
};

/** Error body for any non-2xx response. */
export type ApiError = { error: string };

export const PAGE_SIZE = 50;
export const TESTMAIL_DOMAIN = "inbox.testmail.app";

/** ns.tag@inbox.testmail.app */
export function tagAddress(namespace: string, tag: string): string {
  return `${namespace}.${tag}@${TESTMAIL_DOMAIN}`;
}
