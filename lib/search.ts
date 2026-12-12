import { and, eq, inArray, isNotNull, isNull, not, notInArray, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { emails } from "@/db/schema";
import { isFilterToken, tokenize } from "@/lib/mail-filters";

// ---------------------------------------------------------------------------
// Inline filter parsing (pure)
// ---------------------------------------------------------------------------

/**
 * Filters written inline in `q`. A field left undefined is not filtered.
 * `unread: true` keeps unread only; `unread: false` keeps read only (is:read or -is:unread).
 */
export type InlineFilters = {
  unread?: boolean;
  starred?: boolean;
  hasAttachment?: boolean;
  tags: string[]; // tag:x (several = any of them)
  excludeTags: string[]; // -tag:x
  after?: string; // YYYY-MM-DD, inclusive (received on or after that day)
  before?: string; // YYYY-MM-DD, exclusive (received before that day)
  trash?: true; // in:trash: search the trash instead of live mail
};

export type ParsedQuery = { text: string; filters: InlineFilters };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date in YYYY-MM-DD form. */
export function isIsoDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function unquote(s: string): string {
  return s.replace(/^"/, "").replace(/"$/, "").trim();
}

/** Applies one filter token. Returns false if it is not a filter we understand. */
function applyFilter(f: InlineFilters, token: string): boolean {
  const negated = token.startsWith("-");
  const body = negated ? token.slice(1) : token;
  const colon = body.indexOf(":");
  const key = body.slice(0, colon).toLowerCase();
  const value = unquote(body.slice(colon + 1));
  if (!value) return false;
  const lower = value.toLowerCase();

  switch (key) {
    case "is":
      if (lower === "unread") f.unread = !negated;
      else if (lower === "read") f.unread = negated;
      else if (lower === "starred") f.starred = !negated;
      else if (lower === "unstarred") f.starred = negated;
      else return false;
      return true;
    case "has":
      if (lower === "attachment" || lower === "attachments") {
        f.hasAttachment = !negated;
        return true;
      }
      return false;
    case "tag":
      (negated ? f.excludeTags : f.tags).push(value);
      return true;
    case "after":
    case "before":
      if (negated || !isIsoDate(value)) return false;
      f[key] = value;
      return true;
    case "in":
      if (negated || lower !== "trash") return false;
      f.trash = true;
      return true;
    default:
      return false;
  }
}

/**
 * Split `q` into free text and inline filters, the same way lib/mail-filters.ts
 * tokenises it on the client. Unknown or malformed filters (is:foo, after:soon)
 * stay in the free text.
 */
export function parseSearchQuery(q: string | null | undefined): ParsedQuery {
  const filters: InlineFilters = { tags: [], excludeTags: [] };
  const text: string[] = [];
  for (const token of tokenize(q ?? "")) {
    if (isFilterToken(token) && applyFilter(filters, token)) continue;
    text.push(token);
  }
  return { text: text.join(" ").trim(), filters };
}

/** A free-text term, for the partial (ILIKE / trigram) half of the search. */
export type TextTerm = { value: string; negated: boolean };

/**
 * Terms of the free text in websearch syntax: quoted phrases stay whole, a leading
 * `-` excludes, and a bare `or` makes the positive terms alternatives.
 */
export function textTerms(text: string): { terms: TextTerm[]; anyOf: boolean } {
  const terms: TextTerm[] = [];
  let anyOf = false;
  for (const raw of tokenize(text)) {
    if (raw.toLowerCase() === "or") {
      anyOf = true;
      continue;
    }
    const negated = raw.startsWith("-") && raw.length > 1;
    const value = unquote(negated ? raw.slice(1) : raw);
    if (value) terms.push({ value, negated });
  }
  return { terms, anyOf };
}

/** Escape LIKE wildcards so user input matches literally. */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

// ---------------------------------------------------------------------------
// Request params (zod)
// ---------------------------------------------------------------------------

const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const isoDate = z.string().trim().refine(isIsoDate, "expected YYYY-MM-DD");

export const listParamsSchema = z
  .object({
    view: z.preprocess(emptyToUndefined, z.enum(["all", "unread", "starred", "trash"]).default("all")),
    tag: z.preprocess(emptyToUndefined, z.string().trim().max(200).optional()),
    q: z.preprocess(emptyToUndefined, z.string().max(1000).optional()),
    range: z.preprocess(emptyToUndefined, z.enum(["today", "7d", "30d"]).optional()),
    from: z.preprocess(emptyToUndefined, isoDate.optional()),
    to: z.preprocess(emptyToUndefined, isoDate.optional()),
    attachments: z.preprocess(emptyToUndefined, z.enum(["0", "1"]).optional()).transform((v) => v === "1"),
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100_000).default(1)),
    sync: z.preprocess(emptyToUndefined, z.enum(["0", "1"]).optional()).transform((v) => v !== "0"),
  })
  .refine((p) => !p.from || !p.to || p.from <= p.to, { message: "from must be on or before to", path: ["from"] });

export type ListParams = z.infer<typeof listParamsSchema>;

/** Parse URLSearchParams (or a plain record) into validated list params. Throws ZodError. */
export function parseListParams(sp: URLSearchParams | Record<string, string | undefined>): ListParams {
  const obj = sp instanceof URLSearchParams ? Object.fromEntries(sp.entries()) : sp;
  return listParamsSchema.parse(obj);
}

// ---------------------------------------------------------------------------
// SQL where-clause
// ---------------------------------------------------------------------------

export type WhereOptions = {
  /** Restrict to this testmail namespace (skipped when empty). */
  namespace?: string;
  /** IANA zone for "today" and YYYY-MM-DD boundaries. Default UTC. */
  timeZone?: string;
};

/** Start of the given calendar day in `tz`, as timestamptz. */
function dayStart(day: string, tz: string, plusDays = 0): SQL {
  return sql`((${day}::date + ${plusDays}::int)::timestamp at time zone ${tz})`;
}

/** Free text: full-text search OR partial matches on sender and subject. */
export function textCondition(text: string): SQL | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;

  const fts = sql`${emails.search} @@ websearch_to_tsquery('english', ${trimmed})`;

  const { terms, anyOf } = textTerms(trimmed);
  const partialMatch = (value: string): SQL => {
    const pattern = `%${escapeLike(value)}%`;
    return or(
      sql`${emails.fromAddress} ilike ${pattern}`,
      sql`${emails.fromName} ilike ${pattern}`,
      sql`${emails.subject} ilike ${pattern}`,
    )!;
  };
  const positives = terms.filter((t) => !t.negated).map((t) => partialMatch(t.value));
  if (positives.length === 0) return fts;

  const negatives = terms
    .filter((t) => t.negated)
    .map((t) =>
      not(or(partialMatch(t.value), sql`${emails.search} @@ plainto_tsquery('english', ${t.value})`)!),
    );
  const partial = and(anyOf ? or(...positives) : and(...positives), ...negatives)!;
  return or(fts, partial)!;
}

/** True when the list shows the trash: view=trash, or in:trash in q. */
export function isTrashScope(params: Pick<ListParams, "view" | "q">): boolean {
  return params.view === "trash" || parseSearchQuery(params.q).filters.trash === true;
}

/**
 * Everything that narrows the list: view, tag, q (text + inline filters), dates, attachments.
 * Trashed emails are left out unless the scope is the trash, which shows only them.
 */
export function buildEmailWhere(
  params: Pick<ListParams, "view" | "tag" | "q" | "range" | "from" | "to" | "attachments">,
  opts: WhereOptions = {},
): SQL | undefined {
  const tz = opts.timeZone || "UTC";
  const conds: (SQL | undefined)[] = [];

  if (opts.namespace) conds.push(eq(emails.namespace, opts.namespace));
  conds.push(isTrashScope(params) ? isNotNull(emails.deletedAt) : isNull(emails.deletedAt));

  if (params.view === "unread") conds.push(eq(emails.isRead, false));
  else if (params.view === "starred") conds.push(eq(emails.isStarred, true));

  if (params.tag) conds.push(eq(emails.tag, params.tag));
  if (params.attachments) conds.push(eq(emails.hasAttachments, true));

  if (params.range === "today") {
    conds.push(sql`${emails.receivedAt} >= (date_trunc('day', now() at time zone ${tz}) at time zone ${tz})`);
  } else if (params.range === "7d") {
    conds.push(sql`${emails.receivedAt} >= now() - interval '7 days'`);
  } else if (params.range === "30d") {
    conds.push(sql`${emails.receivedAt} >= now() - interval '30 days'`);
  }
  if (params.from) conds.push(sql`${emails.receivedAt} >= ${dayStart(params.from, tz)}`);
  if (params.to) conds.push(sql`${emails.receivedAt} < ${dayStart(params.to, tz, 1)}`); // inclusive day

  const { text, filters: f } = parseSearchQuery(params.q);
  if (f.unread !== undefined) conds.push(eq(emails.isRead, !f.unread));
  if (f.starred !== undefined) conds.push(eq(emails.isStarred, f.starred));
  if (f.hasAttachment !== undefined) conds.push(eq(emails.hasAttachments, f.hasAttachment));
  if (f.tags.length) conds.push(inArray(emails.tag, f.tags));
  if (f.excludeTags.length) conds.push(notInArray(emails.tag, f.excludeTags));
  if (f.after) conds.push(sql`${emails.receivedAt} >= ${dayStart(f.after, tz)}`);
  if (f.before) conds.push(sql`${emails.receivedAt} < ${dayStart(f.before, tz)}`);
  conds.push(textCondition(text));

  return and(...conds);
}
