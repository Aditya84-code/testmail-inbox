"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export type DialogContentProps = {
  /** Required for accessibility; visually rendered as heading. */
  title: string;
  description?: string;
  children?: ReactNode;
  className?: string;
};

/** Use inside <Dialog open onOpenChange>. Centered, scrim behind, surface-3, radius-lg. */
export function DialogContent({ title, description, children, className }: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="bg-scrim animate-fade-in fixed inset-0 z-50" />
      <DialogPrimitive.Content
        className={cn(
          "bg-surface-3 border-hairline-strong animate-pop-in fixed top-1/2 left-1/2 z-50 w-[calc(100%-32px)] max-w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-lg border p-5",
          className,
        )}
      >
        <DialogPrimitive.Title className="text-heading text-ink">{title}</DialogPrimitive.Title>
        {description ? (
          <DialogPrimitive.Description className="text-row text-ink-muted mt-1">{description}</DialogPrimitive.Description>
        ) : (
          <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
        )}
        <div className="mt-4">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
