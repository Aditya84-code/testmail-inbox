import { HttpError, withUser } from "@/lib/auth/guard";
import { bulkDeleteForever, bulkDeleteSchema } from "@/lib/emails";
import type { DeleteResponse } from "@/lib/types";

// POST /api/emails/bulk-delete { ids (max 500) } → { deleted }
// Deletes forever (with tombstones) only the ids that are in trash; others are skipped.
export const POST = withUser(async (req) => {
  const body: unknown = await req.json().catch(() => {
    throw new HttpError(400, "Body must be JSON");
  });
  const { ids } = bulkDeleteSchema.parse(body);
  const res: DeleteResponse = { deleted: await bulkDeleteForever(ids) };
  return Response.json(res);
});
