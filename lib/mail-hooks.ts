"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

function subscribeVisibility(cb: () => void) {
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
}

/** True while the browser tab is hidden (polling pauses). */
export function usePageHidden(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.hidden,
    () => false,
  );
}

/** The value, delayed by `ms` after it stops changing. */
export function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export const LIST_WIDTH_MIN = 340;
export const LIST_WIDTH_MAX = 560;
const LIST_WIDTH_DEFAULT = 420;
const LIST_WIDTH_KEY = "testmail.listWidth";

export function clampListWidth(n: number): number {
  return Math.min(LIST_WIDTH_MAX, Math.max(LIST_WIDTH_MIN, Math.round(n)));
}

/** Resizable list width, saved in localStorage. Browser-only (call under use(browser())). */
export function useListWidth(): [number, (w: number, save?: boolean) => void] {
  const [width, setWidth] = useState(() => {
    try {
      const saved = Number(window.localStorage.getItem(LIST_WIDTH_KEY));
      return saved ? clampListWidth(saved) : LIST_WIDTH_DEFAULT;
    } catch {
      return LIST_WIDTH_DEFAULT;
    }
  });
  const update = (w: number, save = false) => {
    const next = clampListWidth(w);
    setWidth(next);
    if (!save) return;
    try {
      window.localStorage.setItem(LIST_WIDTH_KEY, String(next));
    } catch {
      // storage blocked: keep the in-memory width
    }
  };
  return [width, update];
}

export function isMacPlatform(): boolean {
  return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
}

/** True when a key event comes from a text field, where single-key shortcuts must not fire. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (target as HTMLInputElement).type;
    return !["checkbox", "radio", "button", "submit", "reset"].includes(type);
  }
  return false;
}
