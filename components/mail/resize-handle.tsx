"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { LIST_WIDTH_MAX, LIST_WIDTH_MIN } from "@/lib/mail-hooks";

/** Drag (or arrow keys) to resize the list between 340 and 560px. */
export function ResizeHandle({
  width,
  onResize,
  className,
}: {
  width: number;
  onResize: (w: number, save?: boolean) => void;
  className?: string;
}) {
  const [drag, setDrag] = useState<{ x: number; w: number } | null>(null);

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize email list"
      aria-valuemin={LIST_WIDTH_MIN}
      aria-valuemax={LIST_WIDTH_MAX}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag({ x: e.clientX, w: width });
      }}
      onPointerMove={(e) => {
        if (drag) onResize(drag.w + e.clientX - drag.x);
      }}
      onPointerUp={(e) => {
        if (!drag) return;
        onResize(drag.w + e.clientX - drag.x, true);
        setDrag(null);
      }}
      onPointerCancel={() => setDrag(null)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 48 : 16;
        if (e.key === "ArrowLeft") onResize(width - step, true);
        else if (e.key === "ArrowRight") onResize(width + step, true);
        else if (e.key === "Home") onResize(LIST_WIDTH_MIN, true);
        else if (e.key === "End") onResize(LIST_WIDTH_MAX, true);
        else return;
        e.preventDefault();
      }}
      className={cn(
        "group relative z-10 -mx-1 w-2 shrink-0 cursor-col-resize touch-none focus-visible:outline-offset-0",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-1/2 w-px -translate-x-1/2 transition-console",
          drag ? "bg-ink-subtle" : "bg-hairline group-hover:bg-hairline-strong group-focus-visible:bg-hairline-strong",
        )}
      />
    </div>
  );
}
