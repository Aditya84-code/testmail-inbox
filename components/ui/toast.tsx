"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type ToastFn = (message: string) => void;
const ToastContext = createContext<ToastFn>(() => {});

/** `const toast = useToast(); toast("Address copied")` */
export function useToast(): ToastFn {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<{ id: number; message: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const counter = useRef(0);

  const toast = useCallback<ToastFn>((message) => {
    clearTimeout(timer.current);
    setItem({ id: ++counter.current, message });
    timer.current = setTimeout(() => setItem(null), 3000);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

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
            className="bg-surface-4 text-ink text-label border-hairline-strong animate-pop-in rounded-md border px-3 py-2"
          >
            {item.message}
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}
