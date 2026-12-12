// Turns Neon Auth (Better Auth) errors into messages a person can act on.
// The client usually returns { error }, but a network failure or an
// unexpected response can also throw, so forms call this for both.

type AuthError = { code?: string; message?: string; status?: number } | null | undefined;

export function authErrorMessage(err: AuthError | unknown, fallback: string): string {
  const e = (err ?? {}) as { code?: string; message?: string; status?: number };
  if (e.code === "INVALID_ORIGIN") {
    return "This site isn't a trusted domain in Neon Auth yet. Add it under Auth → Trusted domains.";
  }
  if (e.status === 429 || e.code === "TOO_MANY_REQUESTS") {
    return "Too many attempts. Wait a minute and try again.";
  }
  if (err instanceof TypeError) {
    return "Can't reach the server. Check your connection and try again.";
  }
  return e.message || fallback;
}
