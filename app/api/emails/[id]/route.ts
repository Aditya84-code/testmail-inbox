import { HttpError, withUser } from "@/lib/auth/guard";
import { deleteEmailForever, emailPatchSchema, getEmailDetail, patchEmail } from "@/lib/emails";
import type { DeleteResponse, EmailDetailResponse, EmailSummary } from "@/lib/types";

type Params = { id: string };

async function readId(params: Promise<Params>): Promise<string> {
  const { id } = await params;
  if (!id || id.length > 500) throw new HttpError(400, "Invalid email id");
  return id;
}

// GET /api/emails/:id: the full email (trashed ones too). Marks it read unless ?markRead=0.
export const GET = withUser<Params>(async (req, { params }) => {
  const id = await readId(params);
  const markRead = req.nextUrl.searchParams.get("markRead") !== "0";
  const email: EmailDetailResponse | null = await getEmailDetail(id, { markRead });
  if (!email) throw new HttpError(404, "Email not found");
  return Response.json(email, { headers: { "Cache-Control": "no-store" } });
});

// PATCH /api/emails/:id { isRead?, isStarred?, deleted? } → EmailSummary
// deleted: true moves it to trash, false restores it.
export const PATCH = withUser<Params>(async (req, { params }) => {
  const id = await readId(params);
  const body: unknown = await req.json().catch(() => {
    throw new HttpError(400, "Body must be JSON");
  });
  const patch = emailPatchSchema.parse(body);
  const email: EmailSummary | null = await patchEmail(id, patch);
  if (!email) throw new HttpError(404, "Email not found");
  return Response.json(email);
});

// DELETE /api/emails/:id: delete forever (with a tombstone). Only for an email in trash.
export const DELETE = withUser<Params>(async (_req, { params }) => {
  const id = await readId(params);
  const result = await deleteEmailForever(id);
  if (result === "missing") throw new HttpError(404, "Email not found");
  if (result === "not_in_trash") throw new HttpError(409, "Move the email to trash before deleting it forever");
  const res: DeleteResponse = { deleted: 1 };
  return Response.json(res);
});
