import { z } from "zod";

// App env vars (not the Neon-managed ones, which db/client.ts and lib/auth read).
// Validated lazily on first use, so a missing var never breaks `next build`.

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

const optionalPositiveInt = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return undefined;
    const n = Number(v);
    if (!Number.isInteger(n) || n <= 0) {
      ctx.addIssue({ code: "custom", message: "must be a positive integer" });
      return z.NEVER;
    }
    return n;
  });

const appEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  /** testmail namespace, e.g. "abc12". Empty string when unset. */
  TESTMAIL_NAMESPACE: z.string().trim().default(""),
  /** The single account allowed in. Lowercased. */
  ALLOWED_EMAIL: optionalString.transform((v) => v?.toLowerCase()),
  /** Delete emails older than this many days from Neon. Unset = keep forever. */
  RETENTION_DAYS: optionalPositiveInt,
  /** Trashed emails are deleted forever after this many days. Default 30. */
  TRASH_RETENTION_DAYS: optionalPositiveInt.transform((v) => v ?? 30),
  /** testmail's own retention for your plan, used to mark attachment links as expired. */
  TESTMAIL_RETENTION_DAYS: optionalPositiveInt,
  /** IANA zone for "today" and YYYY-MM-DD filters. Default UTC. */
  APP_TIMEZONE: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || "UTC")
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, "must be an IANA time zone, e.g. Europe/Berlin"),
});

export type AppEnv = z.infer<typeof appEnvSchema>;

let cached: AppEnv | undefined;

/** Parsed app env. Throws a readable error if a set var is malformed. */
export function getAppEnv(): AppEnv {
  if (cached) return cached;
  const parsed = appEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment: ${detail}`);
  }
  cached = parsed.data;
  return cached;
}

/** For tests. */
export function resetAppEnvCache(): void {
  cached = undefined;
}
