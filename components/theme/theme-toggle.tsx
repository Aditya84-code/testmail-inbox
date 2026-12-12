"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { nextPreference, useTheme, type ThemePreference } from "./theme-provider";

const META: Record<ThemePreference, { icon: LucideIcon; label: string }> = {
  system: { icon: Monitor, label: "System" },
  light: { icon: Sun, label: "Light" },
  dark: { icon: Moon, label: "Dark" },
};

export function themeLabel(p: ThemePreference): string {
  return META[p].label;
}

/** Ghost icon button that cycles system → light → dark. */
export function ThemeToggle({
  shortcut,
  className,
  side,
}: {
  /** Shown in the tooltip, when a keyboard shortcut exists on this screen. */
  shortcut?: string;
  className?: string;
  side?: "top" | "right" | "bottom" | "left";
}) {
  const { preference, setPreference } = useTheme();
  const { icon: Icon, label } = META[preference];
  const next = META[nextPreference(preference)].label;
  return (
    <Tooltip label={`Theme: ${label}`} shortcut={shortcut} side={side}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Theme: ${label}. Switch to ${next}`}
        aria-keyshortcuts={shortcut}
        onClick={() => setPreference(nextPreference(preference))}
        className={className}
      >
        <Icon strokeWidth={1.5} />
      </Button>
    </Tooltip>
  );
}
