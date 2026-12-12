"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";

export function shortcutList(mod: string): { keys: string[]; label: string }[] {
  return [
    { keys: ["j"], label: "Next email" },
    { keys: ["k"], label: "Previous email" },
    { keys: ["Enter"], label: "Open email" },
    { keys: ["u"], label: "Back to list" },
    { keys: ["s"], label: "Star or unstar" },
    { keys: ["⇧", "U"], label: "Mark unread" },
    { keys: ["⇧", "I"], label: "Mark read" },
    { keys: ["#"], label: "Delete (move to trash; in trash, delete forever)" },
    { keys: ["Delete"], label: "Delete" },
    { keys: ["x"], label: "Select or deselect row" },
    { keys: ["Esc"], label: "Clear selection" },
    { keys: ["c"], label: "Copy address" },
    { keys: ["r"], label: "Refresh" },
    { keys: ["t"], label: "Toggle theme (system, light, dark)" },
    { keys: ["/"], label: "Search" },
    { keys: [mod, "K"], label: "Command bar" },
    { keys: ["?"], label: "This sheet" },
  ];
}

export function ShortcutsDialog({
  open,
  onOpenChange,
  modKey,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modKey: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Keyboard shortcuts" description="Single-key shortcuts are off while you type in a field.">
        <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2">
          {shortcutList(modKey).map((s) => (
            <div key={s.label} className="contents">
              <dt className="text-row text-ink-muted">{s.label}</dt>
              <dd className="flex items-center justify-end gap-1">
                {s.keys.map((k) => (
                  <Kbd key={k}>{k}</Kbd>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
