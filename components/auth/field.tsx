import type { ReactNode } from "react";

export function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label text-ink-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

/** Always rendered so the aria-live region exists before the message appears. */
export function FormError({ message }: { message?: string | null }) {
  return (
    <div aria-live="polite" className={message ? "bg-danger-soft text-danger text-label rounded-md px-3 py-2" : undefined}>
      {message}
    </div>
  );
}
