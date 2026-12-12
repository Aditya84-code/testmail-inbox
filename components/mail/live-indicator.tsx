"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export type LiveStatus = "live" | "syncing" | "paused" | "error";

const LABEL: Record<LiveStatus, string> = {
  live: "live",
  syncing: "live",
  paused: "paused",
  error: "sync error",
};

/** 6px dot + mono label. Pulses while syncing; click shows the error when there is one. */
export function LiveIndicator({
  status,
  error,
  lastRunAt,
  onRetry,
}: {
  status: LiveStatus;
  error: string | null;
  lastRunAt: string | null;
  onRetry: () => void;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const isError = status === "error";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const dot = (
    <span
      aria-hidden
      className={cn(
        "size-1.5 shrink-0 rounded-full",
        status === "paused" ? "bg-ink-subtle" : isError ? "bg-warning" : "bg-accent",
        status === "syncing" && "animate-pulse-live",
      )}
    />
  );
  const label = <span className="text-mono-sm text-ink-muted">{LABEL[status]}</span>;
  const title =
    status === "paused"
      ? "Polling paused while the tab is hidden"
      : status === "syncing"
        ? "Syncing new emails"
        : lastRunAt
          ? `Live. Last sync ${new Date(lastRunAt).toLocaleTimeString()}`
          : "Live";

  if (!isError) {
    return (
      <div role="status" aria-live="polite" title={title} className="flex h-7 items-center gap-1.5 px-2">
        {dot}
        {label}
        <span className="sr-only">{title}</span>
      </div>
    );
  }

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Sync error. Show details"
        onClick={() => setOpen((o) => !o)}
        className="hover:bg-surface-2 flex h-7 items-center gap-1.5 rounded-sm px-2 transition-console pointer-coarse:h-10"
      >
        {dot}
        {label}
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Sync error"
          className="bg-surface-3 border-hairline-strong animate-pop-in absolute top-full right-0 z-50 mt-2 w-72 rounded-md border p-3"
        >
          <p className="text-eyebrow text-ink-subtle">Sync error</p>
          <p className="text-label text-danger mt-2 break-words">{error ?? "Unknown error"}</p>
          <div className="mt-3 flex justify-end">
            <Button
              size="compact"
              onClick={() => {
                setOpen(false);
                onRetry();
              }}
            >
              Retry
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
