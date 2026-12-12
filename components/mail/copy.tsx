"use client";

import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { copyText } from "@/lib/format";

/** Copy to clipboard and confirm with a toast. */
export function useCopy() {
  const toast = useToast();
  return async (text: string, done = "Address copied") => {
    const ok = await copyText(text);
    toast(ok ? done : "Couldn't copy to the clipboard");
  };
}

export function CopyButton({
  text,
  label = "Copy address",
  shortcut,
  className,
}: {
  text: string;
  label?: string;
  shortcut?: string;
  className?: string;
}) {
  const copy = useCopy();
  return (
    <Tooltip label={label} shortcut={shortcut}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`${label}: ${text}`}
        className={cn("pointer-coarse:size-10", className)}
        onClick={(e) => {
          e.stopPropagation();
          void copy(text);
        }}
      >
        <Copy strokeWidth={1.5} />
      </Button>
    </Tooltip>
  );
}
