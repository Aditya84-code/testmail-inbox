"use client";

import { LogOut, Menu, RotateCw, Search } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { LiveIndicator, type LiveStatus } from "./live-indicator";

export function TopBar({
  namespace,
  modKey,
  live,
  syncError,
  lastRunAt,
  refreshing,
  onRefresh,
  onOpenCommand,
  onOpenMenu,
  onSignOut,
}: {
  namespace: string | null;
  modKey: string;
  live: LiveStatus;
  syncError: string | null;
  lastRunAt: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  onOpenCommand: () => void;
  onOpenMenu: () => void;
  onSignOut: () => void;
}) {
  return (
    <header className="bg-canvas border-hairline flex h-(--topbar-height) shrink-0 items-center gap-3 border-b px-3">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Open menu"
        onClick={onOpenMenu}
        className="md:hidden pointer-coarse:size-10"
      >
        <Menu strokeWidth={1.5} />
      </Button>

      <div className="flex min-w-0 items-center gap-2">
        <span aria-hidden className="text-ink text-[13px] leading-none">
          ◆
        </span>
        <span className="text-heading text-ink">inbox</span>
        <span className="text-mono text-ink-muted hidden truncate sm:inline" title="Namespace">
          {namespace ? `ns.${namespace}` : "ns.…"}
        </span>
      </div>

      <div className="flex flex-1 justify-center">
        <button
          type="button"
          onClick={onOpenCommand}
          aria-label="Search or jump to"
          aria-keyshortcuts="Control+K Meta+K /"
          className={cn(
            "bg-surface-2 border-hairline-strong hover:border-ink-subtle hidden h-8 w-full max-w-[420px] items-center gap-2 rounded-sm border px-2.5 transition-console md:flex",
          )}
        >
          <Search size={16} strokeWidth={1.5} className="text-ink-muted" />
          <span className="text-row text-ink-subtle flex-1 text-left">Search or jump…</span>
          <Kbd>{modKey}K</Kbd>
        </button>
      </div>

      <div className="flex items-center gap-1">
        <Tooltip label="Search" shortcut="/">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Search"
            onClick={onOpenCommand}
            className="md:hidden pointer-coarse:size-10"
          >
            <Search strokeWidth={1.5} />
          </Button>
        </Tooltip>
        <Tooltip label="Refresh" shortcut="r">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Refresh"
            onClick={onRefresh}
            className="pointer-coarse:size-10"
          >
            <RotateCw strokeWidth={1.5} className={cn(refreshing && "motion-safe:animate-spin")} />
          </Button>
        </Tooltip>
        <LiveIndicator status={live} error={syncError} lastRunAt={lastRunAt} onRetry={onRefresh} />
        <ThemeToggle shortcut="t" className="pointer-coarse:size-10" />
        <Tooltip label="Sign out">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Sign out"
            onClick={onSignOut}
            className="pointer-coarse:size-10"
          >
            <LogOut strokeWidth={1.5} />
          </Button>
        </Tooltip>
      </div>
    </header>
  );
}
