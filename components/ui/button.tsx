import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes, Ref } from "react";

type CommonProps = {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  ref?: Ref<HTMLButtonElement>;
};
type Sized =
  | ({ size?: "default" | "compact" } & { "aria-label"?: string })
  | ({ size: "icon" } & { "aria-label": string });

export type ButtonProps = CommonProps & Sized & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label">;

const variants = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-pressed",
  secondary: "bg-surface-2 text-ink border border-hairline hover:bg-surface-3 active:bg-surface-4",
  ghost: "bg-transparent text-ink-muted hover:bg-surface-2 hover:text-ink active:bg-surface-3",
  danger: "bg-danger-soft text-danger hover:bg-danger/20 active:bg-danger/25",
};
const sizes = {
  default: "h-8 px-3 gap-2",
  compact: "h-7 px-3 gap-1.5",
  icon: "h-7 w-7 p-0",
};

/** Button. size="icon" requires aria-label. Icons inside should be 16px (lucide size={16}). */
export function Button({ variant = "secondary", size = "default", className, type = "button", ref, ...rest }: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "text-row inline-flex shrink-0 items-center justify-center rounded-sm font-medium whitespace-nowrap select-none transition-console active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    />
  );
}
