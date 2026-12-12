"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { browser } from "react-dom";
import { use, useEffect, useEffectEvent, useState, type CSSProperties } from "react";
import { nextPreference, useTheme } from "@/components/theme/theme-provider";
import { useToast } from "@/components/ui/toast";
import {
  mailKeys,
  useBulkPatch,
  useEmailList,
  useOpenEmail,
  usePatchEmail,
  useTags,
  useTrashActions,
} from "@/lib/api-client";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/cn";
import { addFilterToken, hasTrashFilter, removeTrashFilter } from "@/lib/mail-filters";
import { isMacPlatform, isTypingTarget, useListWidth, usePageHidden } from "@/lib/mail-hooks";
import { listParamsOf, navigateMail, useMailParams, type MailParams, type MailView } from "@/lib/mail-url";
import { nextAfterRemoval } from "@/lib/trash";
import { tagAddress, type EmailDetail, type EmailPatch, type EmailSummary } from "@/lib/types";
import { CommandBar, type CommandActions } from "./command-bar";
import { ConfirmDeleteDialog } from "./confirm-delete-dialog";
import { useCopy } from "./copy";
import { EmailList } from "./email-list";
import type { LiveStatus } from "./live-indicator";
import { ReadingPane, ReadingPaneEmpty } from "./reading-pane";
import { ResizeHandle } from "./resize-handle";
import { ShortcutsDialog } from "./shortcuts-dialog";
import { Sidebar, SidebarRail, SidebarSheet } from "./sidebar";
import { TopBar } from "./top-bar";

const EMPTY: ReadonlySet<string> = new Set();
const BASE_TITLE = "Testmail Inbox";
/** Matches --motion-base: how long a row fades out before the optimistic removal. */
const ROW_EXIT_MS = 180;

function addAll(set: ReadonlySet<string>, ids: Iterable<string>): ReadonlySet<string> {
  return new Set([...set, ...ids]);
}
function removeAll(set: ReadonlySet<string>, ids: Iterable<string>): ReadonlySet<string> {
  const drop = new Set(ids);
  return new Set([...set].filter((id) => !drop.has(id)));
}

/** The whole mail UI. Browser-only: render under <Suspense>. */
export function MailApp() {
  use(browser("The mail UI reads the URL, localStorage and the clock."));

  const params = useMailParams();
  const listParams = listParamsOf(params);
  const listKey = JSON.stringify(listParams);
  const hidden = usePageHidden();
  const qc = useQueryClient();
  const toast = useToast();
  const copy = useCopy();
  const router = useRouter();
  const theme = useTheme();

  const list = useEmailList(listParams, { paused: hidden });
  const tagsQ = useTags();
  const patchMut = usePatchEmail();
  const bulkMut = useBulkPatch();
  const markOpened = useOpenEmail();
  const trash = useTrashActions();

  const [modKey] = useState(() => (isMacPlatform() ? "⌘" : "Ctrl "));
  const [listWidth, setListWidth] = useListWidth();
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [manualRefresh, setManualRefresh] = useState(false);
  const [checkedState, setCheckedState] = useState<{ key: string; ids: ReadonlySet<string> }>({ key: "", ids: EMPTY });
  const [cursorRaw, setCursor] = useState<string | null>(null);
  // Pending "Delete forever" / "Empty trash" confirmation.
  const [confirm, setConfirm] = useState<{ ids: string[] | "all"; count: number } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Rows fading out before the optimistic removal, and rows Undo or Restore just put back.
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(EMPTY);
  const [arrived, setArrived] = useState<ReadonlySet<string>>(EMPTY);

  const data = list.data;
  const emails = data?.emails ?? [];
  const namespace = tagsQ.data?.namespace ?? null;
  const checked = checkedState.key === listKey ? checkedState.ids : EMPTY;
  const inList = (id: string | null) => !!id && emails.some((e) => e.id === id);
  const cursorId = inList(cursorRaw) ? cursorRaw : inList(params.id) ? params.id : null;
  const selectedSummary = params.id ? emails.find((e) => e.id === params.id) : undefined;
  const unread = data?.counts.unread ?? 0;

  // Tab title: "(N) Testmail Inbox"
  useEffect(() => {
    document.title = unread > 0 ? `(${unread.toLocaleString("en-US")}) ${BASE_TITLE}` : BASE_TITLE;
  }, [unread]);

  // Keep the keyboard cursor in view.
  useEffect(() => {
    if (cursorId) document.getElementById(`row-${cursorId}`)?.scrollIntoView({ block: "nearest" });
  }, [cursorId]);

  // ---- actions -------------------------------------------------------------

  const go = (patch: Partial<MailParams>) => navigateMail(patch);

  const openEmail = (id: string, opts: { replace?: boolean } = {}) => {
    markOpened(id);
    setCursor(id);
    navigateMail({ id }, opts);
  };
  const closeEmail = () => navigateMail({ id: null });

  const patchEmail = (id: string, patch: EmailPatch) => patchMut.mutate({ id, patch });

  const setChecked = (ids: Iterable<string>) => setCheckedState({ key: listKey, ids: new Set(ids) });
  const toggleCheck = (id: string) => {
    const next = new Set(checked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setChecked(next);
  };
  const bulk = (patch: EmailPatch) => {
    const ids = [...checked];
    if (ids.length === 0) return;
    bulkMut.mutate({ ids, ...patch }, { onSuccess: () => setChecked([]) });
  };

  // ---- trash ---------------------------------------------------------------

  const checkedEmails = () => emails.filter((e) => checked.has(e.id));

  /** Before `removed` leave the list: move the open email or the cursor to the next one. */
  const moveSelectionPast = (removed: ReadonlySet<string>) => {
    const ids = emails.map((e) => e.id);
    if (params.id && removed.has(params.id)) {
      const next = ids.includes(params.id) ? nextAfterRemoval(ids, removed, params.id) : null;
      if (next) openEmail(next, { replace: true });
      else closeEmail();
    } else if (cursorId && removed.has(cursorId)) {
      setCursor(nextAfterRemoval(ids, removed, cursorId));
    }
    if ([...checked].some((id) => removed.has(id))) setChecked([...checked].filter((id) => !removed.has(id)));
  };

  /**
   * Fade the rows out (opacity and a short slide), then run `run`, which makes the optimistic
   * cache update. The rows stay faded until `run` settles, so nothing flashes back in between.
   * With reduced motion `run` starts at once.
   */
  const afterRowExit = <T,>(ids: string[], run: () => Promise<T>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const go = () => {
        run()
          .then(resolve, reject)
          .finally(() => setLeaving((s) => removeAll(s, ids)));
      };
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        go();
        return;
      }
      setLeaving((s) => addAll(s, ids));
      setTimeout(go, ROW_EXIT_MS);
    });

  /** Mark rows as put back, so they slide in (not flash) when the cache reinserts them. */
  const markArrived = async <T,>(ids: string[], run: () => Promise<T>): Promise<T> => {
    setArrived((s) => addAll(s, ids));
    try {
      return await run();
    } finally {
      setArrived((s) => removeAll(s, ids));
    }
  };

  const plural = (n: number, one: string, many: string) => (n === 1 ? one : `${n.toLocaleString("en-US")} ${many}`);

  /** Move to trash, with an Undo toast that restores them where they were. */
  const moveToTrash = (targets: EmailSummary[]) => {
    if (targets.length === 0) return;
    const ids = new Set(targets.map((t) => t.id));
    const wasOpen = params.id && ids.has(params.id) ? params.id : null;
    moveSelectionPast(ids);
    const done = afterRowExit([...ids], () => trash.setDeleted(targets, true));
    const undo = async () => {
      const removed = await done;
      if (!removed) return; // the move failed and was already rolled back
      const ok = await markArrived([...ids], () => trash.undoTrash(targets, removed));
      if (!ok) return;
      if (wasOpen) navigateMail({ id: wasOpen }, { replace: true });
      toast(plural(targets.length, "Restored", "restored"));
    };
    toast(plural(targets.length, "Moved to trash", "moved to trash"), {
      action: { label: "Undo", onClick: () => void undo() },
    });
  };

  const restoreFromTrash = (targets: EmailSummary[]) => {
    if (targets.length === 0) return;
    const ids = targets.map((t) => t.id);
    if (params.view === "trash") moveSelectionPast(new Set(ids));
    void afterRowExit(ids, () => trash.setDeleted(targets, false)).then((r) => {
      if (r) toast(plural(targets.length, "Restored", "restored"));
    });
  };

  const askDeleteForever = (targets: EmailSummary[]) => {
    const ids = targets.filter((t) => t.deletedAt).map((t) => t.id);
    if (ids.length === 0) return;
    setConfirm({ ids, count: ids.length });
    setConfirmOpen(true);
  };

  const askEmptyTrash = () => {
    const count = data?.counts.trash ?? 0;
    if (count === 0) return;
    setConfirm({ ids: "all", count });
    setConfirmOpen(true);
  };

  const runConfirmed = () => {
    if (!confirm) return;
    const { ids } = confirm;
    if (ids === "all") {
      if (params.view === "trash") {
        setChecked([]);
        if (params.id) closeEmail();
      }
      void trash.emptyTrash().then((n) => {
        if (n !== null) toast(`Trash emptied: ${plural(n, "1 email", "emails")} deleted forever`);
      });
    } else {
      moveSelectionPast(new Set(ids));
      void afterRowExit(ids, () => trash.deleteForever(ids)).then((n) => {
        if (n !== null) toast(`${plural(n, "1 email", "emails")} deleted forever`);
      });
    }
  };

  /** `#` / Delete: the selection if any, else the open or cursor email. In trash: delete forever. */
  const deleteKey = () => {
    const sel = checkedEmails();
    const targets = sel.length > 0 ? sel : [targetEmail()].filter((e): e is EmailSummary => !!e);
    if (targets.length === 0) return;
    if (targets.every((t) => t.deletedAt)) askDeleteForever(targets);
    else moveToTrash(targets.filter((t) => !t.deletedAt));
  };

  const refresh = () => {
    setManualRefresh(true);
    void Promise.all([list.refetch(), tagsQ.refetch()]).finally(() => setManualRefresh(false));
  };

  const signOut = async () => {
    try {
      await authClient.signOut();
    } catch {
      toast("Sign-out failed. Try again.");
      return;
    }
    qc.clear();
    router.push("/auth/sign-in");
    router.refresh();
  };

  /** The email the keyboard acts on: the open one, else the cursor row. */
  const targetEmail = (): EmailSummary | EmailDetail | undefined => {
    if (params.id) return selectedSummary ?? qc.getQueryData<EmailDetail>(mailKeys.detail(params.id));
    return emails.find((e) => e.id === cursorId);
  };

  const copyAddress = () => {
    if (!namespace) {
      toast("Address not available yet");
      return;
    }
    const tag = targetEmail()?.tag ?? params.tag ?? "test";
    void copy(tagAddress(namespace, tag));
  };

  const commandActions: CommandActions = {
    // in:trash selects the trash view rather than staying in q.
    applyQuery: (q) => (hasTrashFilter(q) ? go({ view: "trash", tag: null, q: removeTrashFilter(q) }) : go({ q })),
    addFilter: (token) =>
      token.toLowerCase() === "in:trash" ? go({ view: "trash", tag: null }) : go({ q: addFilterToken(params.q, token) }),
    openTag: (tag) => go({ tag }),
    openEmail: (id) => openEmail(id),
    copyAddress,
    deleteEmail: deleteKey,
    refresh,
    signOut: () => void signOut(),
    showShortcuts: () => setShortcutsOpen(true),
  };

  // ---- keyboard ------------------------------------------------------------

  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
      e.preventDefault();
      setCommandOpen((o) => !o);
      return;
    }
    if (commandOpen || shortcutsOpen || menuOpen || confirmOpen) return;
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;

    const move = (delta: number) => {
      if (emails.length === 0) return;
      const idx = emails.findIndex((m) => m.id === cursorId);
      const nextIdx = idx < 0 ? 0 : Math.min(emails.length - 1, Math.max(0, idx + delta));
      const next = emails[nextIdx];
      if (params.id) openEmail(next.id, { replace: true });
      else setCursor(next.id);
    };

    const target = targetEmail();
    switch (e.key) {
      case "/":
        e.preventDefault();
        setCommandOpen(true);
        return;
      case "?":
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      case "j":
        e.preventDefault();
        move(1);
        return;
      case "k":
        e.preventDefault();
        move(-1);
        return;
      case "Enter": {
        const el = e.target instanceof HTMLElement ? e.target : null;
        if (el?.closest("button, a, [role=separator], [role=radio]")) return;
        if (cursorId) {
          e.preventDefault();
          openEmail(cursorId);
        }
        return;
      }
      case "u":
        if (params.id) closeEmail();
        return;
      case "U":
        if (target) patchEmail(target.id, { isRead: false });
        return;
      case "I":
        if (target) patchEmail(target.id, { isRead: true });
        return;
      case "s":
        if (target) patchEmail(target.id, { isStarred: !target.isStarred });
        return;
      case "x":
        if (cursorId) toggleCheck(cursorId);
        else if (emails[0]) {
          setCursor(emails[0].id);
          toggleCheck(emails[0].id);
        }
        return;
      case "Escape":
        if (checked.size > 0) setChecked([]);
        return;
      case "#":
      case "Delete":
        e.preventDefault();
        deleteKey();
        return;
      case "c":
        copyAddress();
        return;
      case "r":
        refresh();
        return;
      case "t":
        theme.setPreference(nextPreference(theme.preference));
        return;
    }
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKeyDown(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // ---- live state ----------------------------------------------------------

  const syncError = data?.sync?.lastError ?? (list.error ? list.error.message : null);
  const live: LiveStatus = hidden ? "paused" : syncError ? "error" : list.isFetching ? "syncing" : "live";

  const sidebarProps = {
    view: params.view,
    activeTag: params.tag,
    counts: data?.counts ?? null,
    tags: tagsQ.data?.tags ?? null,
    tagsError: tagsQ.error ? tagsQ.error.message : null,
    namespace,
    onView: (view: MailView) => go({ view, tag: null }),
    onTag: (tag: string) => go({ tag }),
  };

  const paneOpen = !!params.id;

  return (
    <div className="bg-canvas flex h-dvh flex-col overflow-hidden">
      <TopBar
        namespace={namespace}
        modKey={modKey}
        live={live}
        syncError={syncError}
        lastRunAt={data?.sync?.lastRunAt ?? null}
        refreshing={manualRefresh}
        onRefresh={refresh}
        onOpenCommand={() => setCommandOpen(true)}
        onOpenMenu={() => setMenuOpen(true)}
        onSignOut={() => void signOut()}
      />

      <div className="flex min-h-0 flex-1">
        <Sidebar {...sidebarProps} className="bg-surface-1 border-hairline hidden w-(--sidebar-width) shrink-0 border-r xl:flex" />
        <SidebarRail {...sidebarProps} className="bg-surface-1 border-hairline hidden shrink-0 border-r md:flex xl:hidden" />

        <main className="relative flex min-w-0 flex-1">
          <section
            aria-label="Email list"
            style={{ "--list-w": `${listWidth}px` } as CSSProperties}
            className="bg-surface-1 flex min-w-0 flex-1 flex-col lg:w-(--list-w) lg:flex-none"
          >
            <EmailList
              params={params}
              data={data}
              loading={list.isPending}
              stale={list.isPlaceholderData}
              error={list.error}
              onRetry={() => void list.refetch()}
              namespace={namespace}
              selectedId={params.id}
              cursorId={cursorId}
              checked={checked}
              leavingIds={leaving}
              arrivedIds={arrived}
              onOpen={(id) => openEmail(id)}
              onToggleCheck={toggleCheck}
              onSetChecked={setChecked}
              onPatch={patchEmail}
              onBulk={bulk}
              onNavigate={go}
              onDelete={(email) => moveToTrash([email])}
              onRestore={(email) => restoreFromTrash([email])}
              onBulkDelete={() => moveToTrash(checkedEmails())}
              onBulkRestore={() => restoreFromTrash(checkedEmails())}
              onBulkDeleteForever={() => askDeleteForever(checkedEmails())}
              onEmptyTrash={askEmptyTrash}
            />
          </section>

          <ResizeHandle width={listWidth} onResize={setListWidth} className="hidden lg:block" />

          <section
            aria-label="Reading pane"
            className={cn(
              "bg-surface-1 min-w-0 flex-col lg:static lg:flex lg:flex-1 lg:animate-none",
              paneOpen ? "animate-pane-in absolute inset-0 z-20 flex max-md:fixed max-md:z-40" : "hidden",
            )}
          >
            {params.id ? (
              <ReadingPane
                key={params.id}
                id={params.id}
                summary={selectedSummary}
                onClose={closeEmail}
                onPatch={patchEmail}
                onDelete={(email) => moveToTrash([email])}
                onRestore={(email) => restoreFromTrash([email])}
                onDeleteForever={(email) => askDeleteForever([email])}
              />
            ) : (
              <ReadingPaneEmpty />
            )}
          </section>
        </main>
      </div>

      <SidebarSheet {...sidebarProps} open={menuOpen} onOpenChange={setMenuOpen} />
      <CommandBar open={commandOpen} onOpenChange={setCommandOpen} tags={tagsQ.data?.tags ?? []} actions={commandActions} />
      <ConfirmDeleteDialog
        count={confirm?.count ?? 0}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={runConfirmed}
      />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} modKey={modKey.trim()} />
    </div>
  );
}
