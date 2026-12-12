import { z } from "zod";
import type { NewEmailRow } from "@/db/schema";
import type { Address, Attachment } from "@/lib/types";

// Confirmed in the testmail docs: GET https://api.testmail.app/api/json with
// apikey, namespace, tag, timestamp_from/timestamp_to (ms), limit (max 100),
// offset (max 9899). 429 = rate limited. Everything else (from_parsed,
// to_parsed, attachments, ordering) is parsed defensively.
export const TESTMAIL_ENDPOINT = "https://api.testmail.app/api/json";
export const MAX_LIMIT = 100;
export const MAX_OFFSET = 9899;

export class TestmailRateLimitError extends Error {
  constructor(public retryAfterMs: number) {
    super("testmail rate limit (429)");
  }
}

const addr = z
  .object({ name: z.string().nullish(), address: z.string().nullish() })
  .passthrough();

const attachment = z
  .object({
    filename: z.string().nullish(),
    contentType: z.string().nullish(),
    size: z.number().nullish(),
    downloadUrl: z.string().nullish(),
  })
  .passthrough();

export const testmailEmailSchema = z
  .object({
    id: z.string(),
    tag: z.string().nullish(),
    timestamp: z.number(),
    from: z.string().nullish(),
    from_parsed: z.array(addr).nullish(),
    to_parsed: z.array(addr).nullish(),
    cc_parsed: z.array(addr).nullish(),
    subject: z.string().nullish(),
    text: z.string().nullish(),
    html: z.string().nullish(),
    attachments: z.array(attachment).nullish(),
  })
  .passthrough();

export const testmailResponseSchema = z
  .object({
    result: z.string(),
    message: z.string().nullish(),
    count: z.number().nullish(),
    emails: z.array(z.unknown()).default([]),
  })
  .passthrough();

export type TestmailEmail = z.infer<typeof testmailEmailSchema>;

/** Parse `"Name <a@b>"`, `<a@b>` or `a@b`. */
export function parseFromHeader(from: string | null | undefined): Address | null {
  if (!from) return null;
  const s = from.trim();
  const m = s.match(/^(.*?)\s*<([^<>]+)>\s*$/);
  if (m) {
    const name = m[1].trim().replace(/^"(.*)"$/, "$1").trim();
    return { name: name || null, address: m[2].trim() };
  }
  return s ? { name: null, address: s } : null;
}

function toAddresses(list: z.infer<typeof addr>[] | null | undefined): Address[] {
  return (list ?? [])
    .filter((a) => a.address)
    .map((a) => ({ name: a.name || null, address: a.address as string }));
}

export function mapTestmailEmail(raw: unknown, namespace: string): NewEmailRow {
  const e = testmailEmailSchema.parse(raw);
  const parsed = toAddresses(e.from_parsed)[0] ?? parseFromHeader(e.from);
  const attachments: Attachment[] = (e.attachments ?? []).map((a) => ({
    filename: a.filename ?? "attachment",
    contentType: a.contentType ?? null,
    size: a.size ?? null,
    downloadUrl: a.downloadUrl ?? null,
    expired: false,
  }));
  return {
    id: e.id,
    namespace,
    tag: e.tag ?? "",
    receivedAt: new Date(e.timestamp),
    fromName: parsed?.name ?? null,
    fromAddress: parsed?.address ?? "",
    toAddresses: toAddresses(e.to_parsed),
    ccAddresses: toAddresses(e.cc_parsed),
    subject: e.subject ?? "",
    textBody: e.text ?? null,
    htmlBody: e.html ?? null,
    attachments,
    hasAttachments: attachments.length > 0,
    raw,
  };
}

export type FetchEmailsOpts = {
  apiKey: string;
  namespace: string;
  timestampFrom?: number;
  timestampTo?: number;
  offset?: number;
  limit?: number;
  signal?: AbortSignal;
};

/** One page. Throws TestmailRateLimitError on 429. Returns raw email objects. */
export async function fetchEmails(opts: FetchEmailsOpts): Promise<unknown[]> {
  const url = new URL(TESTMAIL_ENDPOINT);
  url.searchParams.set("apikey", opts.apiKey);
  url.searchParams.set("namespace", opts.namespace);
  url.searchParams.set("limit", String(Math.min(opts.limit ?? MAX_LIMIT, MAX_LIMIT)));
  url.searchParams.set("offset", String(opts.offset ?? 0));
  if (opts.timestampFrom) url.searchParams.set("timestamp_from", String(opts.timestampFrom));
  if (opts.timestampTo) url.searchParams.set("timestamp_to", String(opts.timestampTo));
  const res = await fetch(url, { signal: opts.signal, cache: "no-store" });
  if (res.status === 429) {
    const ra = Number(res.headers.get("retry-after"));
    throw new TestmailRateLimitError(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 60_000);
  }
  if (!res.ok) throw new Error(`testmail HTTP ${res.status}`);
  const body = testmailResponseSchema.parse(await res.json());
  if (body.result !== "success") throw new Error(`testmail: ${body.message ?? body.result}`);
  return body.emails;
}
