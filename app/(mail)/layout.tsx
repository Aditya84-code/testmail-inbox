import type { ReactNode } from "react";

export default function MailLayout({ children }: { children: ReactNode }) {
  return <div className="bg-canvas h-dvh overflow-hidden">{children}</div>;
}
