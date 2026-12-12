import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { deletedEmailIds, emails, syncState, type NewEmailRow } from "@/db/schema";
import { withoutTombstoned } from "@/lib/trash";
import type { SyncStatus } from "@/lib/types";
import {
  fetchEmails,
  mapTestmailEmail,
  MAX_LIMIT,
  MAX_OFFSET,
  TestmailRateLimitError,
} from "@/lib/testmail";

const LOCK_KEY = 727_001;
const MIN_INTERVAL_MS = 5_000;
const POLL_BUDGET_MS = 8_000;
const NOT_CONFIGURED = "TESTMAIL_API_KEY / TESTMAIL_NAMESPACE not configured";

type StateRow = typeof syncState.$inferSelect | undefined;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function toStatus(s: StateRow, newCount = 0): SyncStatus {
  return {
    lastRunAt: s?.lastRunAt?.toISOString() ?? null,
    lastReceivedAt: s?.lastReceivedAt?.toISOString() ?? null,
    lastError: s?.lastError ?? null,
    newCount,
  };
}

export async function getSyncState(): Promise<SyncStatus> {
  try {
    const [s] = await db.select().from(syncState).where(eq(syncState.id, 1));
    return toStatus(s);
  } catch (e) {
    return { lastRunAt: null, lastReceivedAt: null, lastError: errMsg(e), newCount: 0 };
  }
}

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Insert new emails. Existing ids are left alone (ON CONFLICT DO NOTHING), so a
 * resync never resets read, starred or trash state. Ids deleted forever
 * (deleted_email_ids) are skipped, so they are never re-imported.
 */
export async function insertRows(tx: Tx, rows: NewEmailRow[]): Promise<number> {
  let n = 0;
  for (let i = 0; i < rows.length; i += 50) {
    const batch = rows.slice(i, i + 50);
    const tombstoned = await tx
      .select({ id: deletedEmailIds.id })
      .from(deletedEmailIds)
      .where(inArray(deletedEmailIds.id, batch.map((r) => r.id)));
    const fresh = withoutTombstoned(batch, tombstoned.map((t) => t.id));
    if (fresh.length === 0) continue;
    const inserted = await tx
      .insert(emails)
      .values(fresh)
      .onConflictDoNothing({ target: emails.id })
      .returning({ id: emails.id });
    n += inserted.length;
  }
  return n;
}

type RunOpts = { force?: boolean; budgetMs: number | null; backfill?: boolean };

async function run(opts: RunOpts): Promise<SyncStatus> {
  try {
    return await db.transaction(async (tx) => {
      const lock = await tx.execute<{ ok: boolean }>(
        sql`select pg_try_advisory_xact_lock(${LOCK_KEY}) as ok`,
      );
      if (!lock.rows[0]?.ok) {
        const [s] = await tx.select().from(syncState).where(eq(syncState.id, 1));
        return toStatus(s);
      }
      const [state] = await tx.select().from(syncState).where(eq(syncState.id, 1));
      if (
        !opts.force &&
        state?.lastRunAt &&
        Date.now() - state.lastRunAt.getTime() < MIN_INTERVAL_MS
      ) {
        return toStatus(state);
      }

      let newCount = 0;
      let error: string | null = null;
      let watermark: Date | null = state?.lastReceivedAt ?? null;
      const apiKey = process.env.TESTMAIL_API_KEY;
      const namespace = process.env.TESTMAIL_NAMESPACE;

      if (!apiKey || !namespace) {
        error = NOT_CONFIGURED;
      } else {
        const started = Date.now();
        const overBudget = () => opts.budgetMs !== null && Date.now() - started > opts.budgetMs;
        const ac = new AbortController();
        const timer =
          opts.budgetMs !== null ? setTimeout(() => ac.abort(), opts.budgetMs + 4_000) : null;
        let complete = false;
        let maxSeen: Date | null = null;
        try {
          const from = opts.backfill ? 0 : state?.lastReceivedAt?.getTime() ?? 0;
          let to: number | undefined;
          let offset = 0;
          for (;;) {
            if (overBudget()) break; // keep the rest for the next run
            const raw = await fetchEmails({
              apiKey,
              namespace,
              timestampFrom: from || undefined,
              timestampTo: to,
              offset,
              limit: MAX_LIMIT,
              signal: ac.signal,
            });
            const rows: NewEmailRow[] = [];
            for (const r of raw) {
              try {
                rows.push(mapTestmailEmail(r, namespace));
              } catch {
                // skip malformed email, keep syncing
              }
            }
            newCount += await insertRows(tx, rows);
            for (const r of rows) {
              if (!maxSeen || r.receivedAt > maxSeen) maxSeen = r.receivedAt as Date;
            }
            if (raw.length < MAX_LIMIT) {
              complete = true;
              break;
            }
            offset += MAX_LIMIT;
            if (offset > MAX_OFFSET) {
              // offset cap: continue in a time window (results are newest first)
              if (!opts.backfill) break;
              const oldest = rows.reduce<number>(
                (m, r) => Math.min(m, (r.receivedAt as Date).getTime()),
                Infinity,
              );
              if (!Number.isFinite(oldest)) break;
              to = oldest;
              offset = 0;
            }
          }
        } catch (e) {
          if (e instanceof TestmailRateLimitError) {
            error = `testmail rate limit reached; backing off (${Math.round(e.retryAfterMs / 1000)}s)`;
          } else {
            error = errMsg(e);
          }
        } finally {
          if (timer) clearTimeout(timer);
        }
        // Results are newest first, so an unfinished run may have skipped older
        // mail: only advance the watermark after a complete pass.
        if (complete && maxSeen && (!watermark || maxSeen > watermark)) watermark = maxSeen;
      }

      const now = new Date();
      await tx
        .insert(syncState)
        .values({ id: 1, lastReceivedAt: watermark, lastRunAt: now, lastError: error })
        .onConflictDoUpdate({
          target: syncState.id,
          set: { lastReceivedAt: watermark, lastRunAt: now, lastError: error },
        });
      return { lastRunAt: now.toISOString(), lastReceivedAt: watermark?.toISOString() ?? null, lastError: error, newCount };
    });
  } catch (e) {
    const msg = errMsg(e);
    try {
      const now = new Date();
      await db
        .insert(syncState)
        .values({ id: 1, lastRunAt: now, lastError: msg })
        .onConflictDoUpdate({ target: syncState.id, set: { lastRunAt: now, lastError: msg } });
    } catch {
      // database unreachable: report only
    }
    return { ...(await getSyncState()), lastError: msg, newCount: 0 };
  }
}

/** Never throws. Used by GET /api/emails (poll) and the cron route. */
export async function syncIfStale(opts: { force?: boolean } = {}): Promise<SyncStatus> {
  return run({ force: opts.force, budgetMs: POLL_BUDGET_MS });
}

/** Full import, no time budget, ignores the 5s guard. */
export async function backfillAll(): Promise<SyncStatus> {
  return run({ force: true, budgetMs: null, backfill: true });
}

// Retention pruning runs from the cron route (app/api/sync/route.ts), not on every poll.
