"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Hash, Inbox, MailOpen, Star, Trash2, X, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import type { MailView } from "@/lib/mail-url";
import { tagAddress, type TagCount, type ViewCounts } from "@/lib/types";
import { CopyButton } from "./copy";

const VIEW_ITEMS: { view: MailView; label: string; icon: LucideIcon; count: keyof ViewCounts }[] = [
  { view: "all", label: "All", icon: Inbox, count: "all" },
  { view: "unread", label: "Unread", icon: MailOpen, count: "unread" },
  { view: "starred", label: "Starred", icon: Star, count: "starred" },
  { view: "trash", label: "Trash", icon: Trash2, count: "trash" },
];

export type SidebarProps = {
  view: MailView;
  activeTag: string | null;
  counts: ViewCounts | null;
  tags: TagCount[] | null;
  tagsError: string | null;
  namespace: string | null;
  onView: (view: MailView) => void;
  onTag: (tag: string) => void;
};

function fmt(n: number) {
  return n.toLocaleString("en-US");
}

function ActiveMarker() {
  return <span aria-hidden className="bg-accent animate-fade-in absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full" />;
}

/** Full 232px sidebar (≥1280px, and inside the mobile sheet). */
export function Sidebar({ view, activeTag, counts, tags, tagsError, namespace, onView, onTag, className }: SidebarProps & { className?: string }) {
  return (
    <nav aria-label="Mailboxes" className={cn("flex min-h-0 flex-col overflow-y-auto p-3", className)}>
      <h2 className="text-eyebrow text-ink-subtle px-2 pt-1 pb-2">Views</h2>
      <ul className="flex flex-col gap-px">
        {VIEW_ITEMS.map(({ view: v, label, icon: Icon, count }) => {
          const active = v === view && (v !== "all" || !activeTag);
          const n = counts?.[count];
          return (
            <li key={v}>
              <button
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onView(v)}
                className={cn(
                  "text-row relative flex h-[30px] w-full items-center gap-2 rounded-sm px-2 transition-console pointer-coarse:h-10",
                  active ? "bg-surface-3 text-ink" : "text-ink-muted hover:bg-surface-2 hover:text-ink",
                )}
              >
                {active ? <ActiveMarker /> : null}
                <Icon size={16} strokeWidth={1.5} className="shrink-0" />
                <span className="flex-1 truncate text-left">{label}</span>
                {n !== undefined ? (
                  <span
                    className={cn(
                      "text-mono-sm",
                      v === "unread" && n > 0 ? "text-ink" : "text-ink-subtle",
                    )}
                  >
                    {fmt(n)}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      <h2 className="text-eyebrow text-ink-subtle px-2 pt-5 pb-2">Tags</h2>
      {tags === null && !tagsError ? (
        <div className="flex flex-col gap-1 px-2" aria-label="Loading tags" role="status">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-5" />
          ))}
        </div>
      ) : tagsError ? (
        <p className="text-label text-ink-muted px-2">Couldn&apos;t load tags.</p>
      ) : tags && tags.length === 0 ? (
        <p className="text-label text-ink-muted px-2">No tags yet.</p>
      ) : (
        <ul className="flex flex-col gap-px">
          {tags?.map((t) => {
            const active = t.tag === activeTag;
            return (
              <li key={t.tag} className="group relative">
                <button
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => onTag(t.tag)}
                  className={cn(
                    "relative flex h-[30px] w-full items-center gap-2 rounded-sm px-2 transition-console pointer-coarse:h-10",
                    active ? "bg-surface-3 text-ink" : "text-ink-muted hover:bg-surface-2 hover:text-ink",
                  )}
                >
                  {active ? <ActiveMarker /> : null}
                  <span className="text-mono flex-1 truncate text-left">#{t.tag}</span>
                  <span
                    className={cn(
                      "text-mono-sm group-focus-within:invisible group-hover:invisible",
                      t.unread > 0 ? "text-ink-muted" : "text-ink-subtle",
                    )}
                    title={`${fmt(t.count)} emails, ${fmt(t.unread)} unread`}
                  >
                    {fmt(t.count)}
                  </span>
                </button>
                {namespace ? (
                  <CopyButton
                    text={tagAddress(namespace, t.tag)}
                    className="absolute top-1/2 right-0.5 -translate-y-1/2 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </nav>
  );
}

/** 56px icon rail (768–1279px). Counts show in tooltips. */
export function SidebarRail({ view, activeTag, counts, tags, onView, onTag, className }: SidebarProps & { className?: string }) {
  return (
    <nav aria-label="Mailboxes" className={cn("flex min-h-0 w-14 flex-col items-center gap-px overflow-y-auto py-3", className)}>
      {VIEW_ITEMS.map(({ view: v, label, icon: Icon, count }) => {
        const active = v === view && (v !== "all" || !activeTag);
        const n = counts?.[count];
        return (
          <Tooltip key={v} side="right" label={n !== undefined ? `${label} · ${fmt(n)}` : label}>
            <button
              type="button"
              aria-label={n !== undefined ? `${label}, ${fmt(n)}` : label}
              aria-current={active ? "page" : undefined}
              onClick={() => onView(v)}
              className={cn(
                "relative flex size-10 items-center justify-center rounded-sm transition-console",
                active ? "bg-surface-3 text-ink" : "text-ink-muted hover:bg-surface-2 hover:text-ink",
              )}
            >
              {active ? <ActiveMarker /> : null}
              <Icon size={16} strokeWidth={1.5} />
              {v === "unread" && n ? <span aria-hidden className="bg-accent absolute top-2 right-2 size-1.5 rounded-full" /> : null}
            </button>
          </Tooltip>
        );
      })}
      <div aria-hidden className="bg-hairline my-2 h-px w-6" />
      {tags?.map((t) => {
        const active = t.tag === activeTag;
        return (
          <Tooltip key={t.tag} side="right" label={`#${t.tag} · ${fmt(t.count)}`}>
            <button
              type="button"
              aria-label={`Tag ${t.tag}, ${fmt(t.count)} emails`}
              aria-current={active ? "page" : undefined}
              onClick={() => onTag(t.tag)}
              className={cn(
                "text-mono-sm relative flex size-10 items-center justify-center rounded-sm transition-console",
                active ? "bg-surface-3 text-ink" : "text-ink-muted hover:bg-surface-2 hover:text-ink",
              )}
            >
              {active ? <ActiveMarker /> : null}
              {t.tag.length <= 3 ? `#${t.tag}` : <Hash size={16} strokeWidth={1.5} />}
              {t.tag.length > 3 ? <span className="sr-only">{t.tag}</span> : null}
            </button>
          </Tooltip>
        );
      })}
    </nav>
  );
}

/** <768px: the full sidebar as a sheet from the left. */
export function SidebarSheet({
  open,
  onOpenChange,
  ...props
}: SidebarProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const close = () => onOpenChange(false);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="bg-scrim animate-fade-in fixed inset-0 z-50" />
        <DialogPrimitive.Content className="bg-surface-1 border-hairline animate-sheet-in fixed inset-y-0 left-0 z-50 flex w-(--sidebar-width) max-w-[85vw] flex-col border-r">
          <div className="border-hairline flex h-(--topbar-height) shrink-0 items-center justify-between border-b px-3">
            <DialogPrimitive.Title className="text-heading text-ink">Mailboxes</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Views and tags</DialogPrimitive.Description>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close menu" className="pointer-coarse:size-10">
                <X strokeWidth={1.5} />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <Sidebar
            {...props}
            className="flex-1"
            onView={(v) => {
              props.onView(v);
              close();
            }}
            onTag={(t) => {
              props.onTag(t);
              close();
            }}
          />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
