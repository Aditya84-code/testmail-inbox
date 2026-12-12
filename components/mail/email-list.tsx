"use client";

import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Mail, MailOpen, Star, StarOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Tooltip } from "@/components/ui/tooltip";
import { ApiRequestError, type EmailListData } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { dateGroup, type DateGroup } from "@/lib/format";
import type { MailParams } from "@/lib/mail-url";
import { PAGE_SIZE, tagAddress, type EmailPatch, type EmailSummary } from "@/lib/types";
import { CopyButton } from "./copy";
import { EmailRow } from "./email-row";
import { FilterChips } from "./filter-chips";

export type EmailListProps = {
  params: MailParams;
  data: EmailListData | undefined;
  loading: boolean;
  stale: boolean;
  error: Error | null;
  onRetry: () => void;
  namespace: string | null;
  selectedId: string | null;
  cursorId: string | null;
  checked: ReadonlySet<string>;
  onOpen: (id: string) => void;
  onToggleCheck: (id: string) => void;
  onSetChecked: (ids: string[]) => void;
  onPatch: (id: string, patch: EmailPatch) => void;
  onBulk: (patch: EmailPatch) => void;
  onNavigate: (patch: Partial<MailParams>) => void;
};

function scopeLabel(p: MailParams): string {
  if (p.tag) return `#${p.tag}`;
  if (p.view === "unread") return "Unread";
  if (p.view === "starred") return "Starred";
  return "All mail";
}

function groupEmails(emails: EmailSummary[]): { group: DateGroup; emails: EmailSummary[] }[] {
  const out: { group: DateGroup; emails: EmailSummary[] }[] = [];
  for (const e of emails) {
    const g = dateGroup(e.receivedAt);
    const last = out.at(-1);
    if (last && last.group === g) last.emails.push(e);
    else out.push({ group: g, emails: [e] });
  }
  return out;
}

function emptyMessage(p: MailParams): string {
  const filtered = p.q || p.range || p.from || p.to || p.attachments;
  if (filtered) return "No emails match these filters";
  if (p.tag && p.view === "unread") return `No unread emails tagged #${p.tag}`;
  if (p.tag && p.view === "starred") return `No starred emails tagged #${p.tag}`;
  if (p.tag) return `No emails tagged #${p.tag} yet`;
  if (p.view === "unread") return "No unread emails";
  if (p.view === "starred") return "No starred emails";
  return "No emails yet";
}

export function EmailList(props: EmailListProps) {
  const { params, data, loading, stale, error, onRetry, namespace, checked, onSetChecked, onBulk, onNavigate } = props;
  const emails = data?.emails ?? [];
  const ids = emails.map((e) => e.id);
  const checkedOnPage = ids.filter((id) => checked.has(id));
  const all = ids.length > 0 && checkedOnPage.length === ids.length;
  const some = checkedOnPage.length > 0 && !all;
  const bulkMode = checked.size > 0;
  const fresh = new Set(stale ? [] : (data?.freshIds ?? []));

  const syncError = data?.sync?.lastError ?? null;
  const authError = error instanceof ApiRequestError && error.isAuth;
  const bannerMessage = error
    ? data
      ? `Couldn't refresh: ${error.message}`
      : `Couldn't load emails: ${error.message}`
    : syncError
      ? `Sync failed: ${syncError}`
      : null;

  const total = data?.total ?? 0;
  const page = data?.page ?? params.page;
  const pageSize = data?.pageSize ?? PAGE_SIZE;
  const firstIdx = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastIdx = Math.min(total, (page - 1) * pageSize + emails.length);
  const hasPrev = page > 1;
  const hasNext = page * pageSize < total;

  const address = namespace ? tagAddress(namespace, params.tag ?? "test") : null;

  return (
    <>
      {/* toolbar / bulk toolbar */}
      <div className="border-hairline flex h-10 shrink-0 items-center gap-2 border-b px-3 pointer-coarse:h-12">
        <span className="flex w-3.5 justify-center">
          <Checkbox
            aria-label={all ? "Deselect all on this page" : "Select all on this page"}
            checked={all}
            ref={(el) => {
              if (el) el.indeterminate = some;
            }}
            disabled={ids.length === 0}
            onChange={() => onSetChecked(all ? [] : ids)}
          />
        </span>
        {bulkMode ? (
          <div className="flex min-w-0 flex-1 items-center gap-1" role="toolbar" aria-label="Bulk actions">
            <span className="text-label text-ink mr-1 whitespace-nowrap">{checked.size} selected</span>
            <Tooltip label="Mark read">
              <Button variant="ghost" size="icon" aria-label="Mark selected read" onClick={() => onBulk({ isRead: true })} className="pointer-coarse:size-10">
                <MailOpen strokeWidth={1.5} />
              </Button>
            </Tooltip>
            <Tooltip label="Mark unread">
              <Button variant="ghost" size="icon" aria-label="Mark selected unread" onClick={() => onBulk({ isRead: false })} className="pointer-coarse:size-10">
                <Mail strokeWidth={1.5} />
              </Button>
            </Tooltip>
            <Tooltip label="Star">
              <Button variant="ghost" size="icon" aria-label="Star selected" onClick={() => onBulk({ isStarred: true })} className="pointer-coarse:size-10">
                <Star strokeWidth={1.5} />
              </Button>
            </Tooltip>
            <Tooltip label="Unstar">
              <Button variant="ghost" size="icon" aria-label="Unstar selected" onClick={() => onBulk({ isStarred: false })} className="pointer-coarse:size-10">
                <StarOff strokeWidth={1.5} />
              </Button>
            </Tooltip>
            <div className="flex-1" />
            <Tooltip label="Clear selection" shortcut="Esc">
              <Button variant="ghost" size="icon" aria-label="Clear selection" onClick={() => onSetChecked([])} className="pointer-coarse:size-10">
                <X strokeWidth={1.5} />
              </Button>
            </Tooltip>
          </div>
        ) : (
          <h1 className="text-heading text-ink min-w-0 flex-1 truncate">{scopeLabel(params)}</h1>
        )}
      </div>

      {bannerMessage ? (
        <div
          role="alert"
          className="bg-danger-soft text-danger text-label flex h-8 shrink-0 items-center gap-2 px-3"
        >
          <AlertTriangle size={14} strokeWidth={1.5} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate" title={bannerMessage}>
            {bannerMessage}
          </span>
          {authError ? (
            <Link href="/auth/sign-in" className="text-label text-danger hover:bg-danger-soft rounded-sm px-2 py-1 underline-offset-2 hover:underline">
              Sign in
            </Link>
          ) : (
            <Button variant="ghost" size="compact" onClick={onRetry} className="text-danger hover:text-danger h-6 px-2">
              Retry
            </Button>
          )}
        </div>
      ) : null}

      <FilterChips params={params} onChange={onNavigate} />

      <div
        className={cn("min-h-0 flex-1 overflow-y-auto transition-console", stale && "opacity-60")}
        aria-busy={loading || stale}
        id="email-list-scroll"
      >
        {loading ? (
          <SkeletonRows count={12} />
        ) : !data && error ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <AlertTriangle size={32} strokeWidth={1.5} className="text-ink-subtle" />
            <p className="text-row text-ink-muted">Emails couldn&apos;t be loaded.</p>
          </div>
        ) : emails.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <Inbox size={32} strokeWidth={1.5} className="text-ink-subtle" />
            <p className="text-row text-ink-muted">{emptyMessage(params)}</p>
            {address ? (
              <div className="bg-surface-2 border-hairline flex max-w-full items-center gap-1 rounded-sm border py-0.5 pr-0.5 pl-2">
                <span className="text-mono text-ink-muted truncate">{address}</span>
                <CopyButton text={address} />
              </div>
            ) : null}
          </div>
        ) : (
          <div className="px-2 pb-2">
            {groupEmails(emails).map(({ group, emails: rows }) => (
              <section key={group} aria-label={group.toLowerCase()}>
                <h2 className="text-eyebrow text-ink-subtle bg-surface-1 sticky top-0 z-10 flex h-7 items-center px-3">
                  {group}
                </h2>
                <div role="list" className="flex flex-col gap-px">
                  {rows.map((e) => (
                    <EmailRow
                      key={e.id}
                      email={e}
                      selected={e.id === props.selectedId}
                      cursor={e.id === props.cursorId}
                      checked={checked.has(e.id)}
                      bulkMode={bulkMode}
                      fresh={fresh.has(e.id)}
                      namespace={namespace}
                      onOpen={props.onOpen}
                      onToggleCheck={props.onToggleCheck}
                      onPatch={props.onPatch}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <nav
        aria-label="Pagination"
        className="border-hairline flex h-10 shrink-0 items-center justify-between gap-2 border-t px-3 pointer-coarse:h-12"
      >
        <span className="text-mono-sm text-ink-muted" aria-live="polite">
          {data ? `${firstIdx.toLocaleString("en-US")}–${lastIdx.toLocaleString("en-US")} of ${total.toLocaleString("en-US")}` : " "}
        </span>
        <div className="flex items-center gap-1">
          <Tooltip label="Previous page">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous page"
              disabled={!hasPrev}
              onClick={() => onNavigate({ page: page - 1 })}
              className="pointer-coarse:size-10"
            >
              <ChevronLeft strokeWidth={1.5} />
            </Button>
          </Tooltip>
          <Tooltip label="Next page">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next page"
              disabled={!hasNext}
              onClick={() => onNavigate({ page: page + 1 })}
              className="pointer-coarse:size-10"
            >
              <ChevronRight strokeWidth={1.5} />
            </Button>
          </Tooltip>
        </div>
      </nav>
    </>
  );
}
