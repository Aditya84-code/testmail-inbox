"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { format, subDays } from "date-fns";
import { Copy, Filter, Hash, Keyboard, LogOut, Mail, RotateCw, Search, SunMoon, Trash2, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { nextPreference, useTheme } from "@/components/theme/theme-provider";
import { themeLabel } from "@/components/theme/theme-toggle";
import { Kbd } from "@/components/ui/kbd";
import { useEmailSearch } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import { escapeRegExp, highlightTerms, isFilterToken } from "@/lib/mail-filters";
import { useDebounced } from "@/lib/mail-hooks";
import type { TagCount } from "@/lib/types";
import { senderName } from "./email-row";

export type CommandActions = {
  applyQuery: (q: string) => void;
  addFilter: (token: string) => void;
  openTag: (tag: string) => void;
  openEmail: (id: string) => void;
  copyAddress: () => void;
  /** Move the open (or cursor) email to trash; in trash, delete it forever. */
  deleteEmail: () => void;
  refresh: () => void;
  signOut: () => void;
  showShortcuts: () => void;
};

/** Text with each search term wrapped in an ink-on-mint-soft mark. */
export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  if (terms.length === 0 || !text) return <>{text}</>;
  const re = new RegExp(`(${terms.map(escapeRegExp).sort((a, b) => b.length - a.length).join("|")})`, "gi");
  const parts = text.split(re);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="bg-accent-soft text-ink rounded-xs">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

const itemClass =
  "text-row text-ink-muted flex h-9 cursor-pointer items-center gap-2 rounded-sm px-2 select-none data-[selected=true]:bg-surface-4 data-[selected=true]:text-ink pointer-coarse:h-11";

function Item({
  value,
  icon: Icon,
  onSelect,
  children,
  hint,
}: {
  value: string;
  icon: LucideIcon;
  onSelect: () => void;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <Command.Item value={value} onSelect={onSelect} className={itemClass}>
      <Icon size={16} strokeWidth={1.5} className="shrink-0" />
      <span className="flex min-w-0 flex-1 items-center gap-2 truncate">{children}</span>
      {hint ? <Kbd>{hint}</Kbd> : null}
    </Command.Item>
  );
}

function CommandBody({
  tags,
  actions,
  close,
}: {
  tags: TagCount[];
  actions: CommandActions;
  close: () => void;
}) {
  const [input, setInput] = useState("");
  const [afterDate] = useState(() => format(subDays(new Date(), 7), "yyyy-MM-dd"));
  const term = input.trim();
  const debounced = useDebounced(term, 200);
  const search = useEmailSearch(debounced);
  const lower = term.toLowerCase();
  const terms = highlightTerms(debounced);
  const theme = useTheme();

  const run = (fn: () => void) => () => {
    close();
    fn();
  };

  const tagNeedle = lower.replace(/^(#|tag:)/, "");
  const matchedTags = tags.filter((t) => !tagNeedle || t.tag.toLowerCase().includes(tagNeedle)).slice(0, 8);

  const filters = ["is:unread", "is:starred", "has:attachment", "in:trash", `after:${afterDate}`];
  if (isFilterToken(term) && !filters.includes(lower) && !term.includes(" ")) filters.unshift(term);
  const matchedFilters = filters.filter((f) => !lower || f.includes(lower) || lower.startsWith(f.split(":")[0] + ":"));

  const actionItems: { value: string; label: string; detail?: string; icon: LucideIcon; hint?: string; fn: () => void }[] = [
    { value: "action:copy", label: "Copy address", icon: Copy, hint: "c", fn: actions.copyAddress },
    { value: "action:delete", label: "Delete email", icon: Trash2, hint: "#", fn: actions.deleteEmail },
    { value: "action:refresh", label: "Refresh", icon: RotateCw, hint: "r", fn: actions.refresh },
    {
      value: "action:theme",
      label: "Toggle theme",
      detail: `${themeLabel(theme.preference)} → ${themeLabel(nextPreference(theme.preference))}`,
      icon: SunMoon,
      hint: "t",
      fn: () => theme.setPreference(nextPreference(theme.preference)),
    },
    { value: "action:shortcuts", label: "Keyboard shortcuts", icon: Keyboard, hint: "?", fn: actions.showShortcuts },
    { value: "action:signout", label: "Sign out", icon: LogOut, fn: actions.signOut },
  ];
  const matchedActions = actionItems.filter((a) => !lower || `${a.label} ${a.detail ?? ""}`.toLowerCase().includes(lower));

  const results = term.length >= 2 ? (search.data?.emails ?? []).slice(0, 8) : [];
  const groupClass =
    "[&_[cmdk-group-heading]]:text-eyebrow [&_[cmdk-group-heading]]:text-ink-subtle [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5";

  return (
    <Command shouldFilter={false} loop label="Search or jump" className="flex min-h-0 flex-col">
      <div className="border-hairline flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <Search size={16} strokeWidth={1.5} className="text-ink-muted shrink-0" />
        <Command.Input
          autoFocus
          value={input}
          onValueChange={setInput}
          placeholder="Search emails, tags, filters, actions…"
          className="text-body text-ink placeholder:text-ink-subtle h-full min-w-0 flex-1 bg-transparent outline-none focus-visible:outline-none"
        />
        <Kbd className="max-md:hidden">Esc</Kbd>
      </div>
      <Command.List className="max-h-[min(60vh,440px)] overflow-y-auto p-2 max-md:max-h-none max-md:flex-1">
        {term ? (
          <Command.Group heading="Search" className={groupClass}>
            <Item value="apply" icon={Search} hint="↵" onSelect={run(() => actions.applyQuery(term))}>
              <span className="truncate">
                Search for <span className="text-mono text-ink">{term}</span>
              </span>
            </Item>
          </Command.Group>
        ) : null}

        {term.length >= 2 ? (
          <Command.Group heading="Emails" className={groupClass}>
            {search.isFetching && results.length === 0 ? (
              <Command.Loading>
                <p className="text-label text-ink-muted px-2 py-2">Searching…</p>
              </Command.Loading>
            ) : search.isError ? (
              <p className="text-label text-ink-muted px-2 py-2">Search failed: {search.error.message}</p>
            ) : results.length === 0 && search.isSuccess ? (
              <p className="text-label text-ink-muted px-2 py-2">No emails match.</p>
            ) : null}
            {results.map((e) => (
              <Command.Item
                key={e.id}
                value={`email:${e.id}`}
                onSelect={run(() => actions.openEmail(e.id))}
                className={cn(itemClass, "gap-2")}
              >
                <Mail size={16} strokeWidth={1.5} className="shrink-0" />
                <span className="w-[120px] shrink-0 truncate">
                  <Highlight text={senderName(e)} terms={terms} />
                </span>
                <span className="text-ink min-w-0 flex-1 truncate">
                  <Highlight text={e.subject || "(no subject)"} terms={terms} />
                  {e.snippet ? (
                    <span className="text-ink-muted">
                      {" — "}
                      <Highlight text={e.snippet} terms={terms} />
                    </span>
                  ) : null}
                </span>
                <span className="text-mono-sm text-ink-muted shrink-0">{relativeTime(e.receivedAt)}</span>
              </Command.Item>
            ))}
          </Command.Group>
        ) : null}

        {matchedTags.length > 0 ? (
          <Command.Group heading="Tags" className={groupClass}>
            {matchedTags.map((t) => (
              <Item key={t.tag} value={`tag:${t.tag}`} icon={Hash} onSelect={run(() => actions.openTag(t.tag))}>
                <span className="text-mono text-ink-muted truncate">#{t.tag}</span>
                <span className="text-mono-sm text-ink-subtle ml-auto">{t.count.toLocaleString("en-US")}</span>
              </Item>
            ))}
          </Command.Group>
        ) : null}

        {matchedFilters.length > 0 ? (
          <Command.Group heading="Filters" className={groupClass}>
            {matchedFilters.map((f) => (
              <Item key={f} value={`filter:${f}`} icon={Filter} onSelect={run(() => actions.addFilter(f))}>
                <span className="text-mono">{f}</span>
              </Item>
            ))}
          </Command.Group>
        ) : null}

        {matchedActions.length > 0 ? (
          <Command.Group heading="Actions" className={groupClass}>
            {matchedActions.map((a) => (
              <Item key={a.value} value={a.value} icon={a.icon} hint={a.hint} onSelect={run(a.fn)}>
                {a.label}
                {a.detail ? <span className="text-mono-sm text-ink-muted ml-auto">{a.detail}</span> : null}
              </Item>
            ))}
          </Command.Group>
        ) : null}
      </Command.List>
    </Command>
  );
}

/** ⌘K / Ctrl+K / `/` command bar. */
export function CommandBar({
  open,
  onOpenChange,
  tags,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tags: TagCount[];
  actions: CommandActions;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="bg-scrim animate-overlay fixed inset-0 z-50" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            "bg-surface-3 border-hairline-strong animate-dialog fixed top-[12vh] left-1/2 z-50 flex w-[calc(100%-32px)] max-w-[560px] -translate-x-1/2 flex-col overflow-hidden rounded-lg border",
            "max-md:inset-x-0 max-md:top-0 max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:rounded-none max-md:border-x-0 max-md:border-t-0",
          )}
        >
          <DialogPrimitive.Title className="sr-only">Search or jump</DialogPrimitive.Title>
          <CommandBody tags={tags} actions={actions} close={() => onOpenChange(false)} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
