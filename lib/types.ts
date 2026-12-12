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

export type ViewCounts = { all: number; unread: number; starred: number };

/**
 * GET /api/emails
 * Query params (all optional):
 *   view        "all" | "unread" | "starred"            (default "all")
 *   tag         string                                   exact tag
 *   q           string   free text; also accepts inline filters parsed on the server:
 *               is:unread is:read is:starred has:attachment tag:NAME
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
};

/** GET /api/emails/:id → EmailDetail. Also marks it read unless ?markRead=0. */
export type EmailDetailResponse = EmailDetail;

/** PATCH /api/emails/:id body → EmailSummary */
export type EmailPatch = { isRead?: boolean; isStarred?: boolean };

/** PATCH /api/emails/bulk body → BulkPatchResponse */
export type BulkPatch = EmailPatch & { ids: string[] };
export type BulkPatchResponse = { updated: number };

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
