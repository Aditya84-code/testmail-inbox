import { HttpError, withUser } from "@/lib/auth/guard";
import { bulkPatchEmails, bulkPatchSchema } from "@/lib/emails";
import type { BulkPatchResponse } from "@/lib/types";

// PATCH /api/emails/bulk { ids (max 500), isRead?, isStarred?, deleted? } → { updated }
export const PATCH = withUser(async (req) => {
  const body: unknown = await req.json().catch(() => {
    throw new HttpError(400, "Body must be JSON");
  });
  const input = bulkPatchSchema.parse(body);
  const res: BulkPatchResponse = { updated: await bulkPatchEmails(input) };
  return Response.json(res);
});
