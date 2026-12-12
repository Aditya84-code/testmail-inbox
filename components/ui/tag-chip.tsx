import { cn } from "@/lib/cn";
import type { HTMLAttributes } from "react";

export type TagChipProps = HTMLAttributes<HTMLSpanElement> & {
  /** Tag name without '#'. */
  tag: string;
  /** Active filter style (mint soft). */
  active?: boolean;
};

/** Renders `#tag` in mono. */
export function TagChip({ tag, active = false, className, ...rest }: TagChipProps) {
  return (
    <span
      className={cn(
        "text-mono-sm inline-flex items-center rounded-xs px-1.5 py-0.5",
        active ? "bg-accent-soft text-accent" : "bg-surface-2 text-ink-muted border-hairline border",
        className,
      )}
      {...rest}
    >
      #{tag}
    </span>
  );
}
