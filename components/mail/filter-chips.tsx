"use client";

import { X } from "lucide-react";
import { filterTokens, freeText, removeFilterToken, removeFreeText } from "@/lib/mail-filters";
import type { MailParams } from "@/lib/mail-url";

type Chip = { key: string; label: string; remove: Partial<MailParams> };

const RANGE_LABEL = { today: "today", "7d": "last 7 days", "30d": "last 30 days" } as const;

export function activeChips(p: MailParams): Chip[] {
  const chips: Chip[] = [];
  if (p.view !== "all") {
    chips.push({ key: "view", label: p.view === "trash" ? "in:trash" : `is:${p.view}`, remove: { view: "all" } });
  }
  if (p.tag) chips.push({ key: "tag", label: `#${p.tag}`, remove: { tag: null } });
  if (p.range) chips.push({ key: "range", label: RANGE_LABEL[p.range], remove: { range: null } });
  if (p.from) chips.push({ key: "from", label: `after:${p.from}`, remove: { from: null } });
  if (p.to) chips.push({ key: "to", label: `before:${p.to}`, remove: { to: null } });
  if (p.attachments) chips.push({ key: "att", label: "has:attachment", remove: { attachments: false } });
  filterTokens(p.q).forEach((t, i) => chips.push({ key: `q-${i}-${t}`, label: t, remove: { q: removeFilterToken(p.q, t) } }));
  const text = freeText(p.q);
  if (text) chips.push({ key: "text", label: `“${text}”`, remove: { q: removeFreeText(p.q) } });
  return chips;
}

/** Active filters as removable mint chips at the top of the list. */
export function FilterChips({
  params,
  onChange,
}: {
  params: MailParams;
  onChange: (patch: Partial<MailParams>) => void;
}) {
  const chips = activeChips(params);
  if (chips.length === 0) return null;
  return (
    <div className="border-hairline flex shrink-0 flex-wrap items-center gap-1.5 border-b px-3 py-2" aria-label="Active filters" role="group">
      {chips.map((c) => (
        <span
          key={c.key}
          className="text-mono-sm bg-accent-soft text-accent inline-flex max-w-full items-center gap-1 rounded-xs py-0.5 pr-0.5 pl-1.5"
        >
          <span className="truncate">{c.label}</span>
          <button
            type="button"
            aria-label={`Remove filter ${c.label}`}
            onClick={() => onChange(c.remove)}
            className="hover:bg-accent-soft transition-console flex size-4 items-center justify-center rounded-xs pointer-coarse:size-8"
          >
            <X size={12} strokeWidth={1.5} />
          </button>
        </span>
      ))}
      {chips.length > 1 ? (
        <button
          type="button"
          onClick={() =>
            onChange({ view: "all", tag: null, q: "", range: null, from: null, to: null, attachments: false })
          }
          className="text-label text-ink-muted hover:text-ink rounded-xs px-1 transition-console"
        >
          Clear all
        </button>
      ) : null}
    </div>
  );
}
