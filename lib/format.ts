import {
  differenceInCalendarDays,
  differenceInMinutes,
  format,
  isThisYear,
  isToday,
  isYesterday,
  parseISO,
} from "date-fns";

/** Compact list time: "now", "2m", "1h", "14:02" (today, >=6h), "Yesterday", "Mon"-ish dates as "12 Dec", "12 Dec 2025". */
export function relativeTime(iso: string): string {
  const d = parseISO(iso);
  const mins = differenceInMinutes(new Date(), d);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  if (isToday(d)) {
    const hours = Math.floor(mins / 60);
    return hours < 6 ? `${hours}h` : format(d, "HH:mm");
  }
  if (isYesterday(d)) return "Yesterday";
  return isThisYear(d) ? format(d, "d MMM") : format(d, "d MMM yyyy");
}

/** Full date, e.g. "12 Dec 2026, 14:02". */
export function fullDate(iso: string): string {
  return format(parseISO(iso), "d MMM yyyy, HH:mm");
}

/** Human file size: "512 B", "1.5 KB", "2.0 MB". */
export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0 B";
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v >= 10 ? 0 : 1)} ${units[i]}`;
}

export type DateGroup = "TODAY" | "YESTERDAY" | "THIS WEEK" | "EARLIER";

/** Group label for list headers. */
export function dateGroup(iso: string): DateGroup {
  const d = parseISO(iso);
  if (isToday(d)) return "TODAY";
  if (isYesterday(d)) return "YESTERDAY";
  return differenceInCalendarDays(new Date(), d) < 7 ? "THIS WEEK" : "EARLIER";
}

/** Copy text to the clipboard. Resolves true on success. Client only. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
