"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authErrorMessage } from "./errors";
import { authClient } from "@/lib/auth/client";
import { Field, FormError } from "./field";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setError(null);
    setLoading(true);
    let err: { status?: number; code?: string; message?: string } | null = null;
    try {
      ({ error: err } = await authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/auth/reset-password`,
      }));
    } catch (thrown) {
      setLoading(false);
      setError(authErrorMessage(thrown, "Something went wrong. Please try again."));
      return;
    }
    setLoading(false);
    // Neutral outcome: never reveal whether the account exists. Config errors
    // (untrusted domain) and server errors are still shown.
    if (err && (err.code === "INVALID_ORIGIN" || (err.status ?? 500) >= 500)) {
      setError(authErrorMessage(err, "Something went wrong. Please try again."));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="text-row text-ink-muted">
          If that account exists, a reset link was sent.
        </p>
        <Link href="/auth/sign-in" className="text-label text-ink-muted hover:text-ink transition-console">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field id="email" label="Email">
        <Input id="email" name="email" type="email" autoComplete="email" required autoFocus disabled={loading} />
      </Field>
      <FormError message={error} />
      <Button type="submit" variant="primary" className="w-full" disabled={loading} aria-busy={loading}>
        {loading ? "Sending…" : "Send reset link"}
      </Button>
      <Link href="/auth/sign-in" className="text-label text-ink-muted hover:text-ink self-start transition-console">
        Back to sign in
      </Link>
    </form>
  );
}
