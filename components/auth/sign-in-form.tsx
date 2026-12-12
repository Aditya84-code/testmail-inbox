"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth/client";
import { Field, FormError } from "./field";

function safeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/";
  if (raw.startsWith("/auth/")) return "/";
  return raw;
}

export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const target = safeRedirect(params.get("redirect") ?? params.get("callbackUrl") ?? params.get("redirectTo"));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Already signed in: skip the form.
  useEffect(() => {
    let live = true;
    authClient.getSession().then(({ data }) => {
      if (live && data?.user) router.replace(target);
    });
    return () => {
      live = false;
    };
  }, [router, target]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    setLoading(true);
    const { error: err } = await authClient.signIn.email({
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
    });
    if (err) {
      setError(err.message || "Invalid email or password.");
      setLoading(false);
      return;
    }
    router.replace(target);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate={false}>
      <Field id="email" label="Email">
        <Input id="email" name="email" type="email" autoComplete="username" required autoFocus disabled={loading} />
      </Field>
      <Field id="password" label="Password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required disabled={loading} />
      </Field>
      <FormError message={error} />
      <Button type="submit" variant="primary" className="w-full" disabled={loading} aria-busy={loading}>
        {loading ? "Signing in…" : "Sign in"}
      </Button>
      <Link href="/auth/forgot-password" className="text-label text-ink-muted hover:text-ink self-start transition-console">
        Forgot password?
      </Link>
    </form>
  );
}
