export type ClassValue = string | false | null | undefined | 0;

/** Join truthy class names. */
export function cn(...parts: ClassValue[]): string {
  return parts.filter(Boolean).join(" ");
}
