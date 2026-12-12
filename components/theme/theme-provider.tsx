"use client";

import { createContext, use, useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import { THEME_STORAGE_KEY } from "./theme-script";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_CYCLE: readonly ThemePreference[] = ["system", "light", "dark"];

/** system → light → dark → system */
export function nextPreference(p: ThemePreference): ThemePreference {
  return THEME_CYCLE[(THEME_CYCLE.indexOf(p) + 1) % THEME_CYCLE.length];
}

const LIGHT_QUERY = "(prefers-color-scheme: light)";

// ---- external store: localStorage + prefers-color-scheme --------------------

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
/** Used only when localStorage is unavailable, so the choice lasts for this page. */
let memoryPreference: ThemePreference | null = null;

function readPreference(): ThemePreference {
  if (memoryPreference) return memoryPreference;
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function readSystem(): ResolvedTheme {
  return window.matchMedia(LIGHT_QUERY).matches ? "light" : "dark";
}

function resolve(p: ThemePreference, system: ResolvedTheme): ResolvedTheme {
  return p === "system" ? system : p;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia(LIGHT_QUERY);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === THEME_STORAGE_KEY) cb();
  };
  mq.addEventListener("change", cb); // OS theme changed
  window.addEventListener("storage", onStorage); // another tab changed it
  return () => {
    listeners.delete(cb);
    mq.removeEventListener("change", cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Writes html[data-theme], with transitions off for one frame so colours swap at once. */
function applyTheme(theme: ResolvedTheme) {
  const root = document.documentElement;
  if (root.getAttribute("data-theme") === theme) return;
  root.setAttribute("data-theme-switching", "");
  root.setAttribute("data-theme", theme);
  requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-theme-switching")));
}

// ---- context ---------------------------------------------------------------

type ThemeContextValue = {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  setPreference: (p: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function setPreference(p: ThemePreference) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, p);
  } catch {
    memoryPreference = p;
  }
  applyTheme(resolve(p, readSystem()));
  notify();
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Server and hydration render "system"/"dark"; the client snapshot follows right after.
  const preference = useSyncExternalStore(subscribe, readPreference, () => "system" as const);
  const system = useSyncExternalStore(subscribe, readSystem, () => "dark" as const);
  const resolved = resolve(preference, system);

  // The inline <head> script already set data-theme before paint. This keeps it in sync
  // after OS or cross-tab changes, and re-applies it after the dev Strict Mode remount,
  // which resets <html> attributes. It reads the store directly, not the hydration
  // snapshot, so it never writes a stale value.
  useLayoutEffect(() => {
    applyTheme(resolve(readPreference(), readSystem()));
  }, [preference, system]);

  return <ThemeContext value={{ preference, resolved, setPreference }}>{children}</ThemeContext>;
}

export function useTheme(): ThemeContextValue {
  const ctx = use(ThemeContext);
  if (!ctx) throw new Error("useTheme() must be used inside <ThemeProvider>");
  return ctx;
}
