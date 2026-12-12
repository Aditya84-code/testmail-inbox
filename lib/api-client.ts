"use client";

import {
  hashKey,
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { useToast } from "@/components/ui/toast";
import { hasTrashFilter } from "@/lib/mail-filters";
import { listSearchParams, type ListParams } from "@/lib/mail-url";
import {
  addCounts,
  applyTagDelta,
  reinsertIntoList,
  removeFromList,
  trashCountDelta,
  type RemovedEntry,
} from "@/lib/trash";
import type {
  BulkPatch,
  BulkPatchResponse,
  DeleteResponse,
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

/** Delete forever. The email must already be in trash (409 otherwise). */
export function deleteEmailForever(id: string) {
  return request<DeleteResponse>(`/api/emails/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** Delete forever the given ids that are in trash. */
export function bulkDeleteForever(ids: string[]) {
  return request<DeleteResponse>("/api/emails/bulk-delete", { method: "POST", body: JSON.stringify({ ids }) });
}

export function emptyTrashRequest() {
  return request<DeleteResponse>("/api/trash/empty", { method: "POST" });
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

type Flags = { isRead: boolean; isStarred: boolean; tag: string; trashed: boolean };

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
      if (idSet.has(e.id) && !prior.has(e.id)) {
        prior.set(e.id, { isRead: e.isRead, isStarred: e.isStarred, tag: e.tag, trashed: !!e.deletedAt });
      }
    }
  }

  let unreadDelta = 0;
  let starredDelta = 0;
  const tagUnread = new Map<string, number>();
  for (const [, f] of prior) {
    if (f.trashed) continue; // unread/starred counts leave trashed emails out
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
          ...data.counts,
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

// ---------------------------------------------------------------------------
// Trash: move, restore, delete forever, empty
// ---------------------------------------------------------------------------

/** True for a cached list (or command-bar search) that shows the trash. */
function isTrashKey(key: QueryKey): boolean {
  const p = key[2];
  if (key[1] === "list" && p && typeof p === "object") {
    const lp = p as ListParams;
    return lp.view === "trash" || hasTrashFilter(lp.q);
  }
  if (key[1] === "search" && typeof p === "string") return hasTrashFilter(p);
  return false;
}

/** What a move to trash took out of each cached list (by query hash), so Undo can put it back. */
export type RemovedLists = Map<string, RemovedEntry[]>;

/**
 * Move `emails` to trash (deleted = true) or restore them (false) in every cache:
 * they leave the lists on the side they move away from, counts and tag counts
 * shift, and open details get the new deletedAt. `reinsert` (from an earlier
 * move to trash) puts restored emails back where they were.
 */
export function applyLocalTrash(
  qc: QueryClient,
  emails: EmailSummary[],
  deleted: boolean,
  reinsert?: RemovedLists,
): { snapshot: Snapshot; removed: RemovedLists } {
  const ids = new Set(emails.map((e) => e.id));
  const deletedAt = deleted ? new Date().toISOString() : null;
  const delta = trashCountDelta(emails, deleted);
  const snapshot: Snapshot = [];
  const removed: RemovedLists = new Map();
  const mark = (e: EmailSummary) => (ids.has(e.id) ? { ...e, deletedAt: e.deletedAt && deleted ? e.deletedAt : deletedAt } : e);

  for (const [key, data] of qc.getQueriesData<EmailListResponse>({ queryKey: mailKeys.all })) {
    if (!data) continue;
    const kind = key[1];
    if (kind === "detail") {
      const d = data as unknown as EmailDetailResponse;
      if (!ids.has(d.id)) continue;
      snapshot.push([key, data]);
      qc.setQueryData(key, mark(d));
    } else if (kind === "list" || kind === "search") {
      snapshot.push([key, data]);
      let next: EmailListResponse = data;
      if (isTrashKey(key) !== deleted) {
        const r = removeFromList(data, ids);
        next = r.data;
        if (r.removed.length) removed.set(hashKey(key), r.removed);
      } else {
        const back = reinsert?.get(hashKey(key));
        if (back) next = reinsertIntoList(next, back, { deletedAt });
        next = { ...next, emails: next.emails.map(mark) };
      }
      qc.setQueryData<EmailListResponse>(key, { ...next, counts: addCounts(next.counts, delta.counts) });
    }
  }

  const tags = qc.getQueryData<TagsResponse>(mailKeys.tags());
  if (tags && delta.tags.size > 0) {
    snapshot.push([mailKeys.tags(), tags]);
    qc.setQueryData<TagsResponse>(mailKeys.tags(), { ...tags, tags: applyTagDelta(tags.tags, delta.tags) });
  }
  return { snapshot, removed };
}

/** Take deleted-forever emails (or the whole trash, ids = "all") out of every cache. */
export function applyLocalPurge(qc: QueryClient, ids: string[] | "all"): Snapshot {
  const idSet = ids === "all" ? null : new Set(ids);
  const snapshot: Snapshot = [];
  for (const [key, data] of qc.getQueriesData<EmailListResponse>({ queryKey: mailKeys.all })) {
    if (!data || (key[1] !== "list" && key[1] !== "search")) continue;
    snapshot.push([key, data]);
    let next: EmailListResponse = data;
    let gone = 0;
    if (isTrashKey(key)) {
      if (idSet) {
        const r = removeFromList(data, idSet);
        next = r.data;
        gone = r.removed.length;
      } else {
        next = { ...data, emails: [], total: 0 };
      }
    }
    const trash = idSet ? Math.max(0, (data.counts.trash ?? 0) - Math.max(gone, idSet.size)) : 0;
    qc.setQueryData<EmailListResponse>(key, { ...next, counts: { ...next.counts, trash } });
  }
  return snapshot;
}

function invalidateMail(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: mailKeys.lists() });
  void qc.invalidateQueries({ queryKey: mailKeys.searches() });
  void qc.invalidateQueries({ queryKey: mailKeys.tags() });
}

async function cancelLists(qc: QueryClient) {
  await Promise.all([
    qc.cancelQueries({ queryKey: mailKeys.lists() }),
    qc.cancelQueries({ queryKey: mailKeys.searches() }),
  ]);
}

/**
 * Trash actions with optimistic cache updates. Each resolves once the server
 * has answered; on failure the caches roll back, a toast explains, and the
 * promise resolves to null.
 */
export function useTrashActions() {
  const qc = useQueryClient();
  const toast = useToast();

  /** Move to trash (deleted = true) or restore. Resolves to what left each list, for Undo. */
  const setDeleted = async (
    emails: EmailSummary[],
    deleted: boolean,
    reinsert?: RemovedLists,
  ): Promise<RemovedLists | null> => {
    if (emails.length === 0) return null;
    await cancelLists(qc);
    const local = applyLocalTrash(qc, emails, deleted, reinsert);
    const ids = emails.map((e) => e.id);
    try {
      if (ids.length === 1) await patchEmail(ids[0], { deleted });
      else await bulkPatchEmails({ ids, deleted });
      return local.removed;
    } catch (err) {
      rollback(qc, local.snapshot);
      toast(`Couldn't ${deleted ? "move to trash" : "restore"}: ${(err as Error).message}`);
      return null;
    } finally {
      invalidateMail(qc);
    }
  };

  /** Delete forever. Only emails already in trash are deleted. Resolves to how many. */
  const deleteForever = async (ids: string[]): Promise<number | null> => {
    if (ids.length === 0) return null;
    await cancelLists(qc);
    const snapshot = applyLocalPurge(qc, ids);
    try {
      const res = ids.length === 1 ? await deleteEmailForever(ids[0]) : await bulkDeleteForever(ids);
      for (const id of ids) qc.removeQueries({ queryKey: mailKeys.detail(id), exact: true });
      return res.deleted;
    } catch (err) {
      rollback(qc, snapshot);
      toast(`Couldn't delete: ${(err as Error).message}`);
      return null;
    } finally {
      invalidateMail(qc);
    }
  };

  /** Delete every trashed email forever. Resolves to how many. */
  const emptyTrash = async (): Promise<number | null> => {
    await cancelLists(qc);
    const snapshot = applyLocalPurge(qc, "all");
    try {
      return (await emptyTrashRequest()).deleted;
    } catch (err) {
      rollback(qc, snapshot);
      toast(`Couldn't empty the trash: ${(err as Error).message}`);
      return null;
    } finally {
      invalidateMail(qc);
    }
  };

  /** Undo a move to trash: restore, putting the emails back where they were. */
  const undoTrash = (emails: EmailSummary[], removed: RemovedLists) =>
    setDeleted(
      emails.map((e) => ({ ...e, deletedAt: e.deletedAt ?? new Date().toISOString() })),
      false,
      removed,
    );

  return { setDeleted, undoTrash, deleteForever, emptyTrash };
}
