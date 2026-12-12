import { cn } from "@/lib/cn";
import type { InputHTMLAttributes, Ref } from "react";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  /** Error message shown below; turns the border danger. */
  error?: string;
  ref?: Ref<HTMLInputElement>;
};

export function Input({ error, className, id, ref, ...rest }: InputProps) {
  const errId = error && id ? `${id}-error` : undefined;
  return (
    <div className="w-full">
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={errId}
        className={cn(
          "text-row bg-surface-2 text-ink placeholder:text-ink-subtle h-8 w-full rounded-sm border px-2.5 outline-none transition-console focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50",
          error ? "border-danger" : "border-hairline-strong focus:border-accent",
          className,
        )}
        {...rest}
      />
      {error ? (
        <p id={errId} role="alert" className="text-label text-danger mt-1">
          {error}
        </p>
      ) : null}
    </div>
  );
}
