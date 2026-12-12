"use client";

import { Mail, MailOpen, Paperclip, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TagChip } from "@/components/ui/tag-chip";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { fullDate, relativeTime } from "@/lib/format";
import { tagAddress, type EmailSummary } from "@/lib/types";
import { CopyButton } from "./copy";

export type EmailRowProps = {
  email: EmailSummary;
  selected: boolean;
  cursor: boolean;
  checked: boolean;
  bulkMode: boolean;
  fresh: boolean;
  namespace: string | null;
  onOpen: (id: string) => void;
  onToggleCheck: (id: string) => void;
  onPatch: (id: string, patch: { isRead?: boolean; isStarred?: boolean }) => void;
};

export function senderName(e: Pick<EmailSummary, "fromName" | "fromAddress">): string {
  return e.fromName?.trim() || e.fromAddress || "(unknown sender)";
}

export function EmailRow({
  email: e,
  selected,
  cursor,
  checked,
  bulkMode,
  fresh,
  namespace,
  onOpen,
  onToggleCheck,
  onPatch,
}: EmailRowProps) {
  const unread = !e.isRead;
  const sender = senderName(e);
  const subject = e.subject?.trim() || "(no subject)";
  const time = relativeTime(e.receivedAt);
  const showCheckbox = bulkMode || checked;

  const star = (
    <button
      type="button"
      aria-label={e.isStarred ? "Unstar" : "Star"}
      aria-pressed={e.isStarred}
      onClick={() => onPatch(e.id, { isStarred: !e.isStarred })}
      className={cn(
        "pointer-events-auto flex size-5 shrink-0 items-center justify-center rounded-xs transition-console hover:text-ink pointer-coarse:size-10",
        e.isStarred ? "text-star" : "text-ink-subtle",
      )}
    >
      <Star size={14} strokeWidth={1.5} fill={e.isStarred ? "currentColor" : "none"} />
    </button>
  );

  return (
    <div
      role="listitem"
      id={`row-${e.id}`}
      className={cn(
        "group relative h-(--row-height) rounded-sm transition-console max-md:h-14",
        selected ? "bg-surface-3" : checked ? "bg-surface-2" : "hover:bg-surface-2",
        cursor && !selected && "outline-hairline-strong outline -outline-offset-1",
        fresh && "animate-row-in",
      )}
    >
      {fresh ? <span aria-hidden className="animate-row-flash pointer-events-none absolute inset-0 rounded-sm" /> : null}
      {selected ? <span aria-hidden className="bg-accent absolute inset-y-0 left-0 w-0.5 rounded-full" /> : null}

      <button
        type="button"
        onClick={() => onOpen(e.id)}
        aria-current={selected ? "true" : undefined}
        aria-label={`${unread ? "Unread. " : ""}${e.isStarred ? "Starred. " : ""}${sender}: ${subject}. ${time}`}
        className="absolute inset-0 rounded-sm focus-visible:outline-offset-[-2px]"
      />

      <div className="pointer-events-none relative flex h-full items-center gap-2 px-3">
        {/* dot / checkbox slot */}
        <span className="flex w-3.5 shrink-0 items-center justify-center">
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full",
              unread ? "bg-accent" : "bg-transparent",
              showCheckbox ? "hidden" : "group-hover:hidden",
            )}
          />
          <Checkbox
            aria-label={`Select email from ${sender}`}
            checked={checked}
            onChange={() => onToggleCheck(e.id)}
            className={cn("pointer-events-auto", showCheckbox ? "block" : "hidden group-hover:block")}
          />
        </span>
        {star}

        {/* <768px: two lines */}
        <span aria-hidden className="flex min-w-0 flex-1 flex-col gap-0.5 md:hidden">
          <span className="flex min-w-0 items-center gap-2">
            <span className={cn("min-w-0 flex-1 truncate", unread ? "text-row-strong text-ink" : "text-row text-ink-muted")}>
              {sender}
            </span>
            {e.hasAttachments ? <Paperclip size={14} strokeWidth={1.5} className="text-ink-muted shrink-0" /> : null}
            <span className="text-mono-sm text-ink-muted shrink-0">{time}</span>
          </span>
          <span className="text-row text-ink-muted min-w-0 truncate">
            <span className={unread ? "text-ink" : undefined}>{subject}</span>
            {e.snippet ? <span> — {e.snippet}</span> : null}
          </span>
        </span>

        {/* ≥768px: one line */}
        <span aria-hidden className="hidden min-w-0 flex-1 items-center gap-2 md:flex">
          <span
            className={cn("w-[140px] shrink-0 truncate", unread ? "text-row-strong text-ink" : "text-row text-ink-muted")}
          >
            {sender}
          </span>
          <span className="text-row text-ink-muted min-w-0 flex-1 truncate">
            <span className={unread ? "text-row-strong text-ink" : undefined}>{subject}</span>
            {e.snippet ? <span> — {e.snippet}</span> : null}
          </span>
          <TagChip tag={e.tag} className="max-w-[120px] shrink-0 truncate" />
          {e.hasAttachments ? (
            <Paperclip size={14} strokeWidth={1.5} className="text-ink-muted shrink-0" aria-label="Has attachments" />
          ) : null}
        </span>

        <span
          className="text-mono-sm text-ink-muted hidden w-14 shrink-0 text-right group-focus-within:hidden group-hover:hidden md:block"
          title={fullDate(e.receivedAt)}
        >
          {time}
        </span>

        {/* hover actions, in place of the time */}
        <span className="pointer-events-auto hidden shrink-0 items-center gap-0.5 md:group-focus-within:flex md:group-hover:flex">
          <Tooltip label={e.isStarred ? "Unstar" : "Star"} shortcut="s">
            <Button
              variant="ghost"
              size="icon"
              aria-label={e.isStarred ? "Unstar" : "Star"}
              onClick={() => onPatch(e.id, { isStarred: !e.isStarred })}
              className="size-6"
            >
              <Star strokeWidth={1.5} fill={e.isStarred ? "currentColor" : "none"} className={e.isStarred ? "text-star" : undefined} />
            </Button>
          </Tooltip>
          <Tooltip label={unread ? "Mark read" : "Mark unread"} shortcut={unread ? "⇧I" : "⇧U"}>
            <Button
              variant="ghost"
              size="icon"
              aria-label={unread ? "Mark read" : "Mark unread"}
              onClick={() => onPatch(e.id, { isRead: unread })}
              className="size-6"
            >
              {unread ? <MailOpen strokeWidth={1.5} /> : <Mail strokeWidth={1.5} />}
            </Button>
          </Tooltip>
          {namespace ? <CopyButton text={tagAddress(namespace, e.tag)} className="size-6" /> : null}
        </span>
      </div>
    </div>
  );
}
