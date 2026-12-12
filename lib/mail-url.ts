"use client";

import { useSearchParams } from "next/navigation";

// URL state for the mail UI: /?view=unread&tag=signup&q=verify&page=2&id=<emailId>
// Also understands range, from, to and attachments (the extra GET /api/emails params),
// so a bookmarked filtered view round-trips.

export type MailView = "all" | "unread" | "starred" | "trash";
export type DateRange = "today" | "7d" | "30d";

/** Everything that changes which emails the list shows. Used as the list query key. */
export type ListParams = {
  view: MailView;
  tag: string | null;
  q: string;
  page: number;
  range: DateRange | null;
  from: string | null;
  to: string | null;
  attachments: boolean;
};

export type MailParams = ListParams & { id: string | null };

const VIEWS: readonly MailView[] = ["all", "unread", "starred", "trash"];
const RANGES: readonly DateRange[] = ["today", "7d", "30d"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

type Getter = { get(key: string): string | null };

export function parseMailParams(sp: Getter): MailParams {
  const view = sp.get("view");
  const range = sp.get("range");
  const page = Number.parseInt(sp.get("page") ?? "1", 10);
  const from = sp.get("from");
  const to = sp.get("to");
  return {
    view: VIEWS.includes(view as MailView) ? (view as MailView) : "all",
    tag: sp.get("tag")?.trim() || null,
    q: sp.get("q")?.trim() ?? "",
    page: Number.isFinite(page) && page > 0 ? page : 1,
    range: RANGES.includes(range as DateRange) ? (range as DateRange) : null,
    from: from && DATE_RE.test(from) ? from : null,
    to: to && DATE_RE.test(to) ? to : null,
    attachments: sp.get("attachments") === "1",
    id: sp.get("id") || null,
  };
}

export function listParamsOf(p: MailParams): ListParams {
  return {
    view: p.view,
    tag: p.tag,
    q: p.q,
    page: p.page,
    range: p.range,
    from: p.from,
    to: p.to,
    attachments: p.attachments,
  };
}

/** Encode list params the way GET /api/emails expects them. Defaults are omitted. */
export function listSearchParams(p: ListParams): URLSearchParams {
  const s = new URLSearchParams();
  if (p.view !== "all") s.set("view", p.view);
  if (p.tag) s.set("tag", p.tag);
  if (p.q) s.set("q", p.q);
  if (p.range) s.set("range", p.range);
  if (p.from) s.set("from", p.from);
  if (p.to) s.set("to", p.to);
  if (p.attachments) s.set("attachments", "1");
  if (p.page > 1) s.set("page", String(p.page));
  return s;
}

export function mailSearchString(p: MailParams): string {
  const s = listSearchParams(p);
  if (p.id) s.set("id", p.id);
  return s.toString();
}

/** Read the URL state. Must render under a <Suspense> boundary (cacheComponents). */
export function useMailParams(): MailParams {
  return parseMailParams(useSearchParams());
}

const FILTER_KEYS: readonly (keyof MailParams)[] = ["view", "tag", "q", "range", "from", "to", "attachments"];

/**
 * Update the URL with shallow routing (history API; Next.js syncs useSearchParams).
 * Changing any filter resets page to 1 and closes the open email, unless the patch sets them.
 */
export function navigateMail(patch: Partial<MailParams>, opts: { replace?: boolean } = {}): void {
  const current = parseMailParams(new URLSearchParams(window.location.search));
  const filterChanged = FILTER_KEYS.some((k) => k in patch && patch[k] !== current[k]);
  const next: MailParams = {
    ...current,
    ...(filterChanged ? { page: 1, id: null } : null),
    ...patch,
  };
  const search = mailSearchString(next);
  const url = `${window.location.pathname}${search ? `?${search}` : ""}`;
  if (url === `${window.location.pathname}${window.location.search}`) return;
  if (opts.replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
}
