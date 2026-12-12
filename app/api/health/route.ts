import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { withUser } from "@/lib/auth/guard";
import { files, BUCKET } from "@/lib/storage";

// Checks every Neon service end to end. Requires the allowed, signed-in user.
export const GET = withUser(async (_req, { user }) => {
  const result: Record<string, unknown> = {
    auth: { ok: true, email: user.email },
  };

  try {
    const { rows } = await db.execute<{ version: string; users: number }>(
      sql`select version() as version, (select count(*)::int from neon_auth."user") as users`,
    );
    result.postgres = { ok: true, version: rows[0].version.split(" on ")[0], authUsers: rows[0].users };
  } catch (e) {
    result.postgres = { ok: false, error: String(e) };
  }

  const key = `health/${crypto.randomUUID()}.txt`;
  const body = `ok ${new Date().toISOString()}`;
  try {
    await files.upload(key, body, { contentType: "text/plain" });
    const read = await (await files.download(key)).text();
    await files.delete(key);
    result.storage = { ok: read === body, bucket: BUCKET, roundTrip: read === body ? "upload → download → delete" : "mismatch" };
  } catch (e) {
    result.storage = { ok: false, error: String(e) };
  }

  const ok = Object.values(result).every((r) => (r as { ok: boolean }).ok);
  return Response.json({ ok, ...result }, { status: ok ? 200 : 500 });
});
