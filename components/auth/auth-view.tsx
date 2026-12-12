"use client";

import { ThemeToggle } from "@/components/theme/theme-toggle";
import type { AuthViewName } from "./views";
import { SignInForm } from "./sign-in-form";
import { ForgotPasswordForm } from "./forgot-password-form";
import { ResetPasswordForm } from "./reset-password-form";


export function AuthView({ view }: { view: AuthViewName }) {
  return (
    <AuthShell
      title={view === "sign-in" ? "Sign in" : view === "forgot-password" ? "Reset password" : "Set new password"}
    >
      {view === "sign-in" ? <SignInForm /> : view === "forgot-password" ? <ForgotPasswordForm /> : <ResetPasswordForm />}
    </AuthShell>
  );
}

function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main
      className="bg-canvas relative flex min-h-dvh items-center justify-center p-4"
      style={{
        backgroundImage: "radial-gradient(var(--hairline) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
      }}
    >
      <div className="absolute top-3 right-3">
        <ThemeToggle side="left" className="pointer-coarse:size-10" />
      </div>
      <div className="bg-surface-1 border-hairline w-full max-w-[360px] rounded-lg border p-8">
        <p className="text-mono text-ink-muted mb-6" aria-hidden="true">
          <span className="text-accent">◆</span> inbox
        </p>
        <h1 className="text-title text-ink mb-6">{title}</h1>
        {children}
      </div>
    </main>
  );
}
