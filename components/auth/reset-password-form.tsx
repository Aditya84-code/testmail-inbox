"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authErrorMessage } from "./errors";
import { authClient } from "@/lib/auth/client";
import { Field, FormError } from "./field";

export function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const invalid = !token || params.get("error") !== null;
  const [error, setError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!token) return;
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    setError(null);
    if (password !== confirm) {
      setConfirmError("Passwords do not match.");
      return;
    }
    setConfirmError(undefined);
    setLoading(true);
    try {
      const { error: err } = await authClient.resetPassword({ newPassword: password, token });
      if (err) {
        setError(authErrorMessage(err, "This reset link is invalid or has expired."));
        return;
      }
    } catch (thrown) {
      setError(authErrorMessage(thrown, "Couldn't reset the password. Please try again."));
      return;
    } finally {
      setLoading(false);
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="text-row text-ink-muted">
          Your password was updated.
        </p>
        <Link href="/auth/sign-in" className="text-label text-accent hover:text-accent-hover transition-console">
          Continue to sign in
        </Link>
      </div>
    );
  }

  if (invalid) {
    return (
      <div className="flex flex-col gap-4">
        <p role="alert" className="bg-danger-soft text-danger text-label rounded-md px-3 py-2">
          This reset link is invalid or has expired.
        </p>
        <Link href="/auth/forgot-password" className="text-label text-ink-muted hover:text-ink transition-console">
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field id="password" label="New password">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required autoFocus disabled={loading} />
      </Field>
      <Field id="confirm" label="Confirm password">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required disabled={loading} error={confirmError} />
      </Field>
      <FormError message={error} />
      <Button type="submit" variant="primary" className="w-full" disabled={loading} aria-busy={loading}>
        {loading ? "Saving…" : "Set password"}
      </Button>
    </form>
  );
}
