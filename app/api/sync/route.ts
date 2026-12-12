import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { syncIfStale } from "@/lib/sync";
import { pruneOldEmails } from "@/lib/retention";

export const maxDuration = 60;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(req: Request) {
  await connection();
  if (!authorized(req)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const status = await syncIfStale({ force: true });
  let pruned = 0;
  try {
    pruned = await pruneOldEmails(); // no-op unless RETENTION_DAYS is set
  } catch (e) {
    console.error("retention prune failed", e);
  }
  return Response.json({ ...status, pruned });
}

export const GET = handle;
export const POST = handle;
