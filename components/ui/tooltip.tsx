"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type { ReactElement } from "react";
import { Kbd } from "./kbd";

export type TooltipProps = {
  label: string;
  /** Optional keyboard shortcut shown as Kbd. */
  shortcut?: string;
  side?: "top" | "right" | "bottom" | "left";
  /** Single element that receives the trigger (asChild). */
  children: ReactElement;
};

export function Tooltip({ label, shortcut, side = "bottom", children }: TooltipProps) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          className="bg-surface-4 text-ink text-label border-hairline-strong z-50 flex items-center gap-2 rounded-sm border px-2 py-1"
        >
          {label}
          {shortcut ? <Kbd>{shortcut}</Kbd> : null}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
