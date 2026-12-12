"use client";

import { cn } from "@/lib/cn";

export type SegmentedProps<T extends string> = {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  "aria-label"?: string;
  className?: string;
};

/** 28px segmented control, e.g. options=[{value:"html",label:"html"},{value:"text",label:"text"}]. */
export function Segmented<T extends string>({ value, onChange, options, className, ...rest }: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={rest["aria-label"]}
      className={cn("bg-surface-2 inline-flex h-7 items-center gap-0.5 rounded-sm p-0.5", className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "text-label h-6 rounded-xs px-3 transition-console",
              active ? "bg-surface-4 text-ink" : "text-ink-muted hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
