import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { emails } from "@/db/schema";
import { getAppEnv } from "@/lib/env";

/**
 * Delete emails older than RETENTION_DAYS from Neon. Does nothing (returns 0) when
 * RETENTION_DAYS is unset. Starred emails are kept unless keepStarred is false.
 * Safe to call after every sync; the received_at index keeps it cheap.
 */
export async function pruneOldEmails(opts: { keepStarred?: boolean } = {}): Promise<number> {
  const { RETENTION_DAYS: days, TESTMAIL_NAMESPACE: namespace } = getAppEnv();
  if (!days) return 0;
  const keepStarred = opts.keepStarred ?? true;
  const rows = await db
    .delete(emails)
    .where(
      and(
        sql`${emails.receivedAt} < now() - make_interval(days => ${days}::int)`,
        keepStarred ? eq(emails.isStarred, false) : undefined,
        namespace ? eq(emails.namespace, namespace) : undefined,
      ),
    )
    .returning({ id: emails.id });
  return rows.length;
}
