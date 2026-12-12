import { withUser } from "@/lib/auth/guard";
import { listTags } from "@/lib/emails";

// GET /api/tags: every tag with total and unread counts, plus namespace and domain.
export const GET = withUser(async () => {
  return Response.json(await listTags(), { headers: { "Cache-Control": "no-store" } });
});
