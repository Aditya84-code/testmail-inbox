import { withUser } from "@/lib/auth/guard";
import { getViewCounts, listEmails, trashRetentionDays } from "@/lib/emails";
import { parseListParams } from "@/lib/search";
import { getSyncState, syncIfStale } from "@/lib/sync";
import { PAGE_SIZE, type EmailListResponse } from "@/lib/types";

// GET /api/emails: incremental sync (unless sync=0), then one page of summaries.
export const GET = withUser(async (req) => {
  const params = parseListParams(req.nextUrl.searchParams);
  const sync = params.sync ? await syncIfStale() : await getSyncState();
  const [{ emails, total }, counts] = await Promise.all([listEmails(params), getViewCounts()]);
  const body: EmailListResponse = {
    emails,
    total,
    page: params.page,
    pageSize: PAGE_SIZE,
    counts,
    sync,
    trashRetentionDays: trashRetentionDays(),
  };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
});
