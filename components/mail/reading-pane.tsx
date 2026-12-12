"use client";

import { AlertTriangle, ArchiveRestore, ArrowLeft, Mail, MailOpen, Paperclip, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { StarIcon } from "@/components/ui/star-icon";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { TagChip } from "@/components/ui/tag-chip";
import { Tooltip } from "@/components/ui/tooltip";
import { ApiRequestError, useEmailDetail } from "@/lib/api-client";
import { fullDate, relativeTime } from "@/lib/format";
import type { Address, EmailPatch, EmailSummary } from "@/lib/types";
import { AttachmentList } from "./attachments";
import { CopyButton } from "./copy";
import { EmailFrame } from "./email-frame";

function formatAddress(a: Address) {
  return a.name ? `${a.name} <${a.address}>` : a.address;
}

export function ReadingPaneEmpty() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <Mail size={32} strokeWidth={1.5} className="text-ink-subtle" />
      <p className="text-row text-ink-muted">Select an email to read</p>
      <p className="text-label text-ink-muted flex items-center gap-1.5">
        <Kbd>j</Kbd>
        <Kbd>k</Kbd> to move, <Kbd>Enter</Kbd> to open, <Kbd>?</Kbd> for shortcuts
      </p>
    </div>
  );
}

type Mode = "html" | "text";

const MODE_KEY = "bodyMode";

/** Saved body format. Client-only; falls back to "text" when unset or storage is blocked. */
function readSavedMode(): Mode {
  try {
    return window.localStorage.getItem(MODE_KEY) === "html" ? "html" : "text";
  } catch {
    return "text";
  }
}

function saveMode(mode: Mode) {
  try {
    window.localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Storage unavailable: the choice just lasts for this session.
  }
}

export function ReadingPane({
  id,
  summary,
  onClose,
  onPatch,
  onDelete,
  onRestore,
  onDeleteForever,
}: {
  id: string;
  summary: EmailSummary | undefined;
  onClose: () => void;
  onPatch: (id: string, patch: EmailPatch) => void;
  /** Move to trash. */
  onDelete: (email: EmailSummary) => void;
  /** For a trashed email: restore it, or delete it forever (asks first). */
  onRestore: (email: EmailSummary) => void;
  onDeleteForever: (email: EmailSummary) => void;
}) {
  const detailQ = useEmailDetail(id);
  const detail = detailQ.data;
  const email = detail ?? summary;
  const [mode, setModeState] = useState<Mode>(readSavedMode);
  const setMode = (m: Mode) => {
    setModeState(m);
    saveMode(m);
  };
  const hasHtml = !!detail?.htmlBody?.trim();
  const hasText = !!detail?.textBody?.trim();
  // An email with only HTML shows it without touching the saved choice.
  const activeMode: Mode = mode === "text" && !hasText && hasHtml ? "html" : mode;

  const notFound = detailQ.error instanceof ApiRequestError && detailQ.error.status === 404;
  const subject = email?.subject?.trim() || "(no subject)";

  return (
    <article aria-label={email ? subject : "Email"} className="flex h-full min-h-0 flex-col overflow-y-auto">
      <header className="border-hairline shrink-0 border-b px-6 pt-4 pb-4 max-md:px-4">
        <div className="animate-pop-in mx-auto flex max-w-(--reading-max-width) flex-col gap-2">
          <div className="flex items-start gap-2">
            <Tooltip label="Back to list" shortcut="u">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Back to list"
                onClick={onClose}
                className="-ml-1 lg:hidden pointer-coarse:size-10"
              >
                <ArrowLeft strokeWidth={1.5} />
              </Button>
            </Tooltip>
            {email ? (
              <h1 className="text-title text-ink min-w-0 flex-1 break-words">{subject}</h1>
            ) : (
              <Skeleton className="h-6 flex-1" />
            )}
            {email ? (
              <div className="flex shrink-0 items-center gap-0.5">
                <Tooltip label={email.isRead ? "Mark unread" : "Mark read"} shortcut={email.isRead ? "⇧U" : "⇧I"}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={email.isRead ? "Mark unread" : "Mark read"}
                    onClick={() => onPatch(email.id, { isRead: !email.isRead })}
                    className="pointer-coarse:size-10"
                  >
                    {email.isRead ? <Mail strokeWidth={1.5} /> : <MailOpen strokeWidth={1.5} />}
                  </Button>
                </Tooltip>
                <Tooltip label={email.isStarred ? "Unstar" : "Star"} shortcut="s">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={email.isStarred ? "Unstar" : "Star"}
                    aria-pressed={email.isStarred}
                    onClick={() => onPatch(email.id, { isStarred: !email.isStarred })}
                    className="pointer-coarse:size-10"
                  >
                    <StarIcon on={email.isStarred} strokeWidth={1.5} className={email.isStarred ? "text-star" : undefined} />
                  </Button>
                </Tooltip>
                {email.deletedAt ? (
                  <>
                    <Button variant="secondary" size="compact" onClick={() => onRestore(email)} className="ml-1 pointer-coarse:h-10">
                      <ArchiveRestore strokeWidth={1.5} />
                      Restore
                    </Button>
                    <Tooltip label="Delete forever" shortcut="#">
                      <Button variant="danger" size="compact" onClick={() => onDeleteForever(email)} className="ml-1 pointer-coarse:h-10">
                        <Trash2 strokeWidth={1.5} />
                        <span className="max-sm:sr-only">Delete forever</span>
                      </Button>
                    </Tooltip>
                  </>
                ) : (
                  <Tooltip label="Delete" shortcut="#">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete"
                      onClick={() => onDelete(email)}
                      className="pointer-coarse:size-10"
                    >
                      <Trash2 strokeWidth={1.5} />
                    </Button>
                  </Tooltip>
                )}
              </div>
            ) : null}
          </div>

          {email ? (
            <div className="flex flex-col gap-1">
              <p className="text-label flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="text-ink">{email.fromName || email.fromAddress}</span>
                {email.fromName ? <span className="text-mono text-ink-muted break-all">&lt;{email.fromAddress}&gt;</span> : null}
              </p>
              {detail ? (
                <>
                  {detail.to.map((a) => (
                    <p key={a.address} className="text-label flex min-w-0 items-center gap-1">
                      <span className="text-ink-muted">→</span>
                      <span className="text-mono text-ink-muted min-w-0 truncate" title={formatAddress(a)}>
                        {a.address}
                      </span>
                      <CopyButton text={a.address} shortcut="c" />
                    </p>
                  ))}
                  {detail.cc.length > 0 ? (
                    <p className="text-label text-ink-muted flex min-w-0 gap-1">
                      <span>cc</span>
                      <span className="text-mono truncate">{detail.cc.map(formatAddress).join(", ")}</span>
                    </p>
                  ) : null}
                </>
              ) : detailQ.isPending ? (
                <Skeleton className="h-4 w-64" />
              ) : null}
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <TagChip tag={email.tag} />
                <span className="text-mono-sm text-ink-muted">{relativeTime(email.receivedAt)}</span>
                <span className="text-label text-ink-muted">{fullDate(email.receivedAt)}</span>
              </div>
            </div>
          ) : null}

          {detail ? (
            <div className="mt-2 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <Segmented<Mode>
                  aria-label="Body format"
                  value={activeMode}
                  onChange={setMode}
                  options={
                    hasHtml
                      ? [
                          { value: "html", label: "html" },
                          { value: "text", label: "text" },
                        ]
                      : [{ value: "text", label: "text" }]
                  }
                />
                {detail.attachments.length > 0 ? (
                  <span className="text-mono-sm text-ink-muted flex items-center gap-1">
                    <Paperclip size={14} strokeWidth={1.5} aria-hidden />
                    {detail.attachments.length}
                    <span className="sr-only"> attachments</span>
                  </span>
                ) : null}
              </div>
              <AttachmentList attachments={detail.attachments} />
            </div>
          ) : null}
        </div>
      </header>

      <div className="flex min-h-[400px] flex-1 flex-col px-6 py-4 max-md:px-4">
        <div className="animate-pop-in mx-auto flex w-full max-w-(--reading-max-width) flex-1 flex-col">
          {detail ? (
            activeMode === "html" && hasHtml && detail.htmlBody ? (
              <EmailFrame html={detail.htmlBody} title={subject} />
            ) : (
              <pre className="text-mono text-ink bg-surface-2 border-hairline rounded-md border p-6 break-words whitespace-pre-wrap max-md:p-4">
                {detail.textBody?.trim() || "(This email has no text body.)"}
              </pre>
            )
          ) : detailQ.error ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center" role="alert">
              <AlertTriangle size={32} strokeWidth={1.5} className="text-ink-subtle" />
              <p className="text-row text-ink-muted">
                {notFound ? "This email no longer exists." : `Couldn't load this email: ${detailQ.error.message}`}
              </p>
              {!notFound ? (
                <Button size="compact" onClick={() => void detailQ.refetch()}>
                  Retry
                </Button>
              ) : null}
            </div>
          ) : (
            <Skeleton className="min-h-[400px] flex-1 rounded-md" />
          )}
        </div>
      </div>
    </article>
  );
}
