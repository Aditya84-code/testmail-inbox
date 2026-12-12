"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { useToast } from "@/components/ui/toast";
import { listSearchParams, type ListParams } from "@/lib/mail-url";
import type {
  BulkPatch,
  BulkPatchResponse,
  EmailDetailResponse,
  EmailListResponse,
  EmailPatch,
  EmailSummary,
  TagsResponse,
} from "@/lib/types";

// ---------------------------------------------------------------------------
// Fetch layer
// ---------------------------------------------------------------------------

export const POLL_INTERVAL_MS = Number(process.env.NEXT_PUBLIC_POLL_INTERVAL_MS) || 10_000;

export class ApiRequestError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
  get isAuth(): boolean {
    return this.status === 401 || this.status === 403;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : null),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiRequestError("Network error. Check your connection.", 0);
  }
  // The auth proxy redirects unauthenticated requests to the sign-in page.
  if (res.redirected && new URL(res.url).pathname.startsWith("/auth")) {
    throw new ApiRequestError("Your session has ended. Sign in again.", 401);
  }
  const isJson = (res.headers.get("content-type") ?? "").includes("application/json");
  const body: unknown = isJson ? await res.json().catch(() => null) : null;
  if (!res.ok) {
    const msg =
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : `Request failed (${res.status})`;
    throw new ApiRequestError(msg, res.status);
  }
  if (!isJson) throw new ApiRequestError("Unexpected response from the server.", res.status);
  return body as T;
}

export function fetchEmails(params: ListParams, opts: { sync?: boolean; signal?: AbortSignal } = {}) {
  const s = listSearchParams(params);
  if (opts.sync === false) s.set("sync", "0");
  const qs = s.toString();
  return request<EmailListResponse>(`/api/emails${qs ? `?${qs}` : ""}`, { signal: opts.signal });
}

export function fetchEmail(id: string, opts: { markRead?: boolean; signal?: AbortSignal } = {}) {
  const qs = opts.markRead === false ? "?markRead=0" : "";
  return request<EmailDetailResponse>(`/api/emails/${encodeURIComponent(id)}${qs}`, { signal: opts.signal });
}

export function patchEmail(id: string, patch: EmailPatch) {
  return request<EmailSummary>(`/api/emails/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function bulkPatchEmails(body: BulkPatch) {
  return request<BulkPatchResponse>("/api/emails/bulk", { method: "PATCH", body: JSON.stringify(body) });
}

export function fetchTags(signal?: AbortSignal) {
  return request<TagsResponse>("/api/tags", { signal });
}

// ---------------------------------------------------------------------------
// Query keys
// ---------------------------------------------------------------------------

export const mailKeys = {
  all: ["emails"] as const,
  lists: () => ["emails", "list"] as const,
  list: (p: ListParams) => ["emails", "list", p] as const,
  searches: () => ["emails", "search"] as const,
  search: (q: string) => ["emails", "search", q] as const,
  details: () => ["emails", "detail"] as const,
  detail: (id: string) => ["emails", "detail", id] as const,
  tags: () => ["tags"] as const,
};

/** List data plus the ids that arrived in this poll (for the slide-in + flash). */
export type EmailListData = EmailListResponse & { freshIds: string[] };

function retryPolicy(count: number, error: Error): boolean {
  if (error instanceof ApiRequestError && error.status > 0 && error.status < 500) return false;
  return count < 2;
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/** The live, polled email list. Runs the incremental sync on every request. */
export function useEmailList(params: ListParams, opts: { paused: boolean }) {
  const qc = useQueryClient();
  const key = mailKeys.list(params);
  return useQuery({
    queryKey: key,
    queryFn: async ({ signal }): Promise<EmailListData> => {
      const prev = qc.getQueryData<EmailListData>(key);
      const res = await fetchEmails(params, { signal });
      let freshIds: string[] = [];
      if (prev) {
        // Only ids newer than anything seen before in this view count as new,
        // so emails shifting in from another page don't animate.
        const seen = new Set(prev.emails.map((e) => e.id));
        const newest = prev.emails.reduce((max, e) => (e.receivedAt > max ? e.receivedAt : max), "");
        freshIds = res.emails.filter((e) => !seen.has(e.id) && e.receivedAt > newest).map((e) => e.id);
      }
      if (res.sync?.newCount > 0) void qc.invalidateQueries({ queryKey: mailKeys.tags() });
      return { ...res, freshIds };
    },
    placeholderData: keepPreviousData,
    refetchInterval: opts.paused ? false : POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 5_000,
    retry: retryPolicy,
  });
}

/** Command-bar search. Skips the sync. Enable only for a non-empty term. */
export function useEmailSearch(q: string) {
  const term = q.trim();
  return useQuery({
    queryKey: mailKeys.search(term),
    queryFn: ({ signal }) =>
      fetchEmails(
        { view: "all", tag: null, q: term, page: 1, range: null, from: null, to: null, attachments: false },
        { sync: false, signal },
      ),
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: false,
  });
}

/** One email for the reading pane. The GET marks it read on the server. */
export function useEmailDetail(id: string | null) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: mailKeys.detail(id ?? ""),
    queryFn: async ({ signal }) => {
      const detail = await fetchEmail(id!, { signal });
      // Server marked it read: mirror that in lists and counts.
      applyLocalPatch(qc, [detail.id], { isRead: true }, { skipDetail: true });
      return { ...detail, isRead: true };
    },
    enabled: !!id,
    staleTime: Infinity,
    retry: retryPolicy,
  });
}

export function useTags() {
  return useQuery({
    queryKey: mailKeys.tags(),
    queryFn: ({ signal }) => fetchTags(signal),
    staleTime: 60_000,
    retry: retryPolicy,
  });
}

// ---------------------------------------------------------------------------
// Optimistic cache updates
// ---------------------------------------------------------------------------

type Snapshot = [QueryKey, unknown][];

type Flags = { isRead: boolean; isStarred: boolean; tag: string };

function clampAdd(n: number, d: number) {
  return Math.max(0, n + d);
}

/**
 * Apply a read/star patch to every cached list, search result, detail and tag count.
 * Counts move by the difference from each email's last known state, so applying
 * the same patch twice is harmless. Returns a snapshot for rollback.
 */
export function applyLocalPatch(
  qc: QueryClient,
  ids: string[],
  patch: EmailPatch,
  opts: { skipDetail?: boolean } = {},
): Snapshot {
  const idSet = new Set(ids);
  const snapshot: Snapshot = [];
  // Lists first: they are polled, so their state is the freshest.
  const lists = qc
    .getQueriesData<EmailListResponse>({ queryKey: mailKeys.all })
    .sort((a, b) => Number(a[0][1] === "detail") - Number(b[0][1] === "detail"));
  const tags = qc.getQueryData<TagsResponse>(mailKeys.tags());

  // Last known state of each id.
  const prior = new Map<string, Flags>();
  for (const [, data] of lists) {
    if (!data) continue;
    const list = "emails" in data ? data.emails : [data as unknown as EmailSummary];
    for (const e of list) {
      if (idSet.has(e.id) && !prior.has(e.id)) prior.set(e.id, { isRead: e.isRead, isStarred: e.isStarred, tag: e.tag });
    }
  }

  let unreadDelta = 0;
  let starredDelta = 0;
  const tagUnread = new Map<string, number>();
  for (const [, f] of prior) {
    if (patch.isRead !== undefined && patch.isRead !== f.isRead) {
      const d = patch.isRead ? -1 : 1;
      unreadDelta += d;
      tagUnread.set(f.tag, (tagUnread.get(f.tag) ?? 0) + d);
    }
    if (patch.isStarred !== undefined && patch.isStarred !== f.isStarred) starredDelta += patch.isStarred ? 1 : -1;
  }

  const apply = <T extends EmailSummary>(e: T): T => (idSet.has(e.id) ? { ...e, ...patch } : e);

  for (const [key, data] of lists) {
    if (!data) continue;
    const kind = key[1];
    if (kind === "detail") {
      if (opts.skipDetail) continue;
      const d = data as unknown as EmailDetailResponse;
      if (!idSet.has(d.id)) continue;
      snapshot.push([key, data]);
      qc.setQueryData(key, apply(d));
    } else if (kind === "list" || kind === "search") {
      snapshot.push([key, data]);
      qc.setQueryData<EmailListResponse>(key, {
        ...data,
        emails: data.emails.map(apply),
        counts: {
          all: data.counts.all,
          unread: clampAdd(data.counts.unread, unreadDelta),
          starred: clampAdd(data.counts.starred, starredDelta),
        },
      });
    }
  }

  if (tags && tagUnread.size > 0) {
    snapshot.push([mailKeys.tags(), tags]);
    qc.setQueryData<TagsResponse>(mailKeys.tags(), {
      ...tags,
      tags: tags.tags.map((t) => (tagUnread.has(t.tag) ? { ...t, unread: clampAdd(t.unread, tagUnread.get(t.tag)!) } : t)),
    });
  }
  return snapshot;
}

function rollback(qc: QueryClient, snapshot: Snapshot | undefined) {
  for (const [key, data] of snapshot ?? []) qc.setQueryData(key, data);
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export function usePatchEmail() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: EmailPatch }) => patchEmail(id, patch),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: mailKeys.lists() });
      return applyLocalPatch(qc, [id], patch);
    },
    onError: (err, _vars, snapshot) => {
      rollback(qc, snapshot);
      toast(`Couldn't update email: ${err.message}`);
    },
    onSettled: (_data, _err, { patch }) => {
      if (patch.isRead !== undefined) void qc.invalidateQueries({ queryKey: mailKeys.tags() });
    },
  });
}

export function useBulkPatch() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (body: BulkPatch) => bulkPatchEmails(body),
    onMutate: async ({ ids, ...patch }) => {
      await qc.cancelQueries({ queryKey: mailKeys.lists() });
      return applyLocalPatch(qc, ids, patch);
    },
    onError: (err, _vars, snapshot) => {
      rollback(qc, snapshot);
      toast(`Couldn't update emails: ${err.message}`);
    },
    onSuccess: (res) => toast(`${res.updated.toLocaleString("en-US")} updated`),
    onSettled: (_d, _e, { isRead }) => {
      if (isRead !== undefined) void qc.invalidateQueries({ queryKey: mailKeys.tags() });
    },
  });
}

/**
 * Opening an email: mark it read in the caches right away. If its detail is
 * already cached, refetch it so the server's GET marks it read again.
 */
export function useOpenEmail() {
  const qc = useQueryClient();
  return (id: string) => {
    let wasUnread = false;
    for (const [, data] of qc.getQueriesData<EmailListResponse>({ queryKey: mailKeys.lists() })) {
      if (data?.emails.some((e) => e.id === id && !e.isRead)) wasUnread = true;
    }
    if (!wasUnread) return;
    const cached = qc.getQueryData(mailKeys.detail(id));
    applyLocalPatch(qc, [id], { isRead: true });
    if (cached) void qc.invalidateQueries({ queryKey: mailKeys.detail(id) });
  };
}
