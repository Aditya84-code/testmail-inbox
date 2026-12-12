// Pure helpers for the trash: used by sync (server) and the optimistic cache
// updates (client). No database or React imports, so they are easy to test.

import type { EmailSummary, TagCount, ViewCounts } from "@/lib/types";

/** Rows whose id is not in `tombstoned` (ids deleted forever). */
export function withoutTombstoned<T extends { id: string }>(rows: T[], tombstoned: Iterable<string>): T[] {
  const skip = new Set(tombstoned);
  return skip.size === 0 ? rows : rows.filter((r) => !skip.has(r.id));
}

/**
 * Where the selection goes after `removed` leave the list: the first remaining
 * email after `anchor`, else the last remaining one before it, else null.
 * With no anchor (or one not in the list), the first remaining email.
 */
export function nextAfterRemoval(ids: readonly string[], removed: ReadonlySet<string>, anchor: string | null): string | null {
  const idx = anchor ? ids.indexOf(anchor) : -1;
  if (idx < 0) return ids.find((id) => !removed.has(id)) ?? null;
  for (let i = idx + 1; i < ids.length; i++) if (!removed.has(ids[i])) return ids[i];
  for (let i = idx - 1; i >= 0; i--) if (!removed.has(ids[i])) return ids[i];
  return null;
}

/** An email taken out of a cached list, with its position, so Undo can put it back. */
export type RemovedEntry = { index: number; email: EmailSummary };

type ListLike = { emails: EmailSummary[]; total: number };

/** The list without `ids`, its total lowered to match, and what was removed. */
export function removeFromList<T extends ListLike>(data: T, ids: ReadonlySet<string>): { data: T; removed: RemovedEntry[] } {
  const removed: RemovedEntry[] = [];
  const kept: EmailSummary[] = [];
  data.emails.forEach((email, index) => {
    if (ids.has(email.id)) removed.push({ index, email });
    else kept.push(email);
  });
  if (removed.length === 0) return { data, removed };
  return { data: { ...data, emails: kept, total: Math.max(0, data.total - removed.length) }, removed };
}

/** Put removed emails back at their old positions (skipping any already there). */
export function reinsertIntoList<T extends ListLike>(data: T, removed: readonly RemovedEntry[], patch: Partial<EmailSummary> = {}): T {
  const present = new Set(data.emails.map((e) => e.id));
  const back = removed.filter((r) => !present.has(r.email.id)).sort((a, b) => a.index - b.index);
  if (back.length === 0) return data;
  const emails = [...data.emails];
  for (const r of back) emails.splice(Math.min(r.index, emails.length), 0, { ...r.email, ...patch });
  return { ...data, emails, total: data.total + back.length };
}

type Flags = Pick<EmailSummary, "tag" | "isRead" | "isStarred" | "deletedAt">;

/**
 * How sidebar and tag counts move when `emails` go to trash (deleted = true)
 * or come back (false). Emails already in the target state are ignored.
 */
export function trashCountDelta(
  emails: readonly Flags[],
  deleted: boolean,
): { counts: ViewCounts; tags: Map<string, { count: number; unread: number }> } {
  const counts: ViewCounts = { all: 0, unread: 0, starred: 0, trash: 0 };
  const tags = new Map<string, { count: number; unread: number }>();
  const sign = deleted ? -1 : 1;
  for (const e of emails) {
    if ((e.deletedAt !== null) === deleted) continue;
    counts.all += sign;
    counts.trash -= sign;
    if (!e.isRead) counts.unread += sign;
    if (e.isStarred) counts.starred += sign;
    const t = tags.get(e.tag) ?? { count: 0, unread: 0 };
    t.count += sign;
    if (!e.isRead) t.unread += sign;
    tags.set(e.tag, t);
  }
  return { counts, tags };
}

/** Add a delta to counts, never below zero. */
export function addCounts(a: ViewCounts, d: ViewCounts): ViewCounts {
  const add = (x: number | undefined, y: number) => Math.max(0, (x ?? 0) + y);
  return { all: add(a.all, d.all), unread: add(a.unread, d.unread), starred: add(a.starred, d.starred), trash: add(a.trash, d.trash) };
}

/** Apply a per-tag delta. Tags that drop to 0 emails are removed; new tags are not invented. */
export function applyTagDelta(tags: TagCount[], delta: Map<string, { count: number; unread: number }>): TagCount[] {
  if (delta.size === 0) return tags;
  return tags
    .map((t) => {
      const d = delta.get(t.tag);
      return d ? { ...t, count: Math.max(0, t.count + d.count), unread: Math.max(0, t.unread + d.unread) } : t;
    })
    .filter((t) => t.count > 0);
}
