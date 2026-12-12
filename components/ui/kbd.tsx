import { cn } from "@/lib/cn";
import type { HTMLAttributes } from "react";

/** Keyboard hint chip, e.g. <Kbd>⌘K</Kbd>. */
export function Kbd({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "text-kbd bg-surface-3 text-ink-muted border-hairline-strong inline-flex items-center rounded-xs border px-[5px] py-px",
        className,
      )}
      {...rest}
    />
  );
}
