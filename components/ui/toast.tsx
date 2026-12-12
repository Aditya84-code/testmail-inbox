"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type ToastAction = { label: string; onClick: () => void };
export type ToastOptions = {
  /** One button in the toast, e.g. Undo. Clicking it runs onClick and closes the toast. */
  action?: ToastAction;
  /** How long it stays, in ms. Default 3000, or 5000 with an action. */
  duration?: number;
};

type ToastFn = (message: string, opts?: ToastOptions) => void;
const ToastContext = createContext<ToastFn>(() => {});

/** `const toast = useToast(); toast("Address copied")`, or `toast("Moved to trash", { action: { label: "Undo", onClick } })` */
export function useToast(): ToastFn {
  return useContext(ToastContext);
}

type Item = { id: number; message: string; action?: ToastAction; closing?: boolean };

const EXIT_MS = 120;

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<Item | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const counter = useRef(0);

  /** Fade out (data-state=closed), then unmount. */
  const hide = useCallback(() => {
    clearTimeout(timer.current);
    clearTimeout(exitTimer.current);
    if (reducedMotion()) {
      setItem(null);
      return;
    }
    setItem((i) => (i ? { ...i, closing: true } : i));
    exitTimer.current = setTimeout(() => setItem(null), EXIT_MS);
  }, []);

  const toast = useCallback<ToastFn>((message, opts = {}) => {
    clearTimeout(timer.current);
    clearTimeout(exitTimer.current);
    setItem({ id: ++counter.current, message, action: opts.action });
    timer.current = setTimeout(hide, opts.duration ?? (opts.action ? 5000 : 3000));
  }, [hide]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(exitTimer.current);
    },
    [],
  );

  const runAction = (action: ToastAction) => {
    hide();
    action.onClick();
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex justify-center"
      >
        {item ? (
          <div
            key={item.id}
            data-state={item.closing ? "closed" : "open"}
            className="bg-surface-4 text-ink text-label border-hairline-strong animate-toast flex items-center gap-3 rounded-md border px-3 py-2"
          >
            <span>{item.message}</span>
            {item.action ? (
              <button
                type="button"
                onClick={() => runAction(item.action!)}
                className="text-label text-accent hover:bg-surface-3 pointer-events-auto -my-1 -mr-1.5 rounded-sm px-1.5 py-1 font-semibold transition-console pointer-coarse:py-2"
              >
                {item.action.label}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}
