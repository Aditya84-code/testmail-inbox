import { cn } from "@/lib/cn";
import type { InputHTMLAttributes, Ref } from "react";

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { ref?: Ref<HTMLInputElement> };

/** Small styled native checkbox (14px). Pass aria-label. */
export function Checkbox({ className, ref, ...rest }: CheckboxProps) {
  return (
    <input
      ref={ref}
      type="checkbox"
      className={cn(
        "bg-surface-2 border-hairline-strong checked:bg-accent checked:border-accent size-3.5 shrink-0 cursor-pointer appearance-none rounded-xs border transition-console",
        "checked:bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'%3E%3Cpath d='M3 7.5l2.5 2.5L11 4.5' fill='none' stroke='%2304130C' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")]",
        className,
      )}
      {...rest}
    />
  );
}
