import { withUser } from "@/lib/auth/guard";
import { emptyTrash } from "@/lib/emails";
import type { DeleteResponse } from "@/lib/types";

// POST /api/trash/empty → { deleted }: deletes every trashed email forever (with tombstones).
export const POST = withUser(async () => {
  const res: DeleteResponse = { deleted: await emptyTrash() };
  return Response.json(res);
});
