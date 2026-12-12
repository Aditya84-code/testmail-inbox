import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { addFilterToken, hasTrashFilter, isFilterToken, removeTrashFilter } from "@/lib/mail-filters";
import {
  buildEmailWhere,
  escapeLike,
  isIsoDate,
  isTrashScope,
  parseListParams,
  parseSearchQuery,
  textTerms,
} from "@/lib/search";

const dialect = new PgDialect();
const render = (params: Parameters<typeof buildEmailWhere>[0], opts?: Parameters<typeof buildEmailWhere>[1]) => {
  const where = buildEmailWhere(params, opts);
  return where ? dialect.sqlToQuery(where) : null;
};
const base = { view: "all" as const, attachments: false };

describe("parseSearchQuery", () => {
  it("returns empty text and no filters for empty input", () => {
    expect(parseSearchQuery("")).toEqual({ text: "", filters: { tags: [], excludeTags: [] } });
    expect(parseSearchQuery(undefined).text).toBe("");
  });

  it("parses every inline filter and keeps the free text", () => {
    const { text, filters } = parseSearchQuery(
      "verify is:unread is:starred has:attachment tag:signup after:2026-01-01 before:2026-02-01 code",
    );
    expect(text).toBe("verify code");
    expect(filters).toEqual({
      unread: true,
      starred: true,
      hasAttachment: true,
      tags: ["signup"],
      excludeTags: [],
      after: "2026-01-01",
      before: "2026-02-01",
    });
  });

  it("is:read means unread=false; negation flips", () => {
    expect(parseSearchQuery("is:read").filters.unread).toBe(false);
    expect(parseSearchQuery("-is:unread").filters.unread).toBe(false);
    expect(parseSearchQuery("-is:starred").filters.starred).toBe(false);
    expect(parseSearchQuery("-has:attachment").filters.hasAttachment).toBe(false);
    expect(parseSearchQuery("-tag:spam").filters.excludeTags).toEqual(["spam"]);
  });

  it("is case-insensitive on keys and values", () => {
    const { filters } = parseSearchQuery("IS:UNREAD Has:Attachment");
    expect(filters.unread).toBe(true);
    expect(filters.hasAttachment).toBe(true);
  });

  it("keeps tag case and accepts quoted tags", () => {
    expect(parseSearchQuery("tag:SignUp").filters.tags).toEqual(["SignUp"]);
    expect(parseSearchQuery('tag:"reset-pw"').filters.tags).toEqual(["reset-pw"]);
  });

  it("leaves unknown or malformed filters in the free text", () => {
    const { text, filters } = parseSearchQuery("is:foo after:2026-13-01 before:soon has:link hello");
    expect(text).toBe("is:foo after:2026-13-01 before:soon has:link hello");
    expect(filters).toEqual({ tags: [], excludeTags: [] });
  });

  it("keeps websearch syntax in the text: phrases, -exclude, or", () => {
    const { text } = parseSearchQuery('"reset your password" -newsletter or welcome tag:auth');
    expect(text).toBe('"reset your password" -newsletter or welcome');
  });

  it("round-trips tokens the UI adds with addFilterToken", () => {
    let q = "stripe";
    for (const t of ["is:unread", "has:attachment", "tag:billing", "after:2026-03-04"]) q = addFilterToken(q, t);
    const { text, filters } = parseSearchQuery(q);
    expect(text).toBe("stripe");
    expect(filters).toMatchObject({ unread: true, hasAttachment: true, tags: ["billing"], after: "2026-03-04" });
  });
});

describe("in:trash", () => {
  it("parses as a filter and leaves the free text", () => {
    const { text, filters } = parseSearchQuery("invoice in:trash is:unread");
    expect(text).toBe("invoice");
    expect(filters).toMatchObject({ trash: true, unread: true });
  });

  it("is case-insensitive and accepts quotes", () => {
    expect(parseSearchQuery("IN:Trash").filters.trash).toBe(true);
    expect(parseSearchQuery('in:"trash"').filters.trash).toBe(true);
  });

  it("leaves unknown in: values, and -in:trash, in the text", () => {
    expect(parseSearchQuery("in:inbox").text).toBe("in:inbox");
    expect(parseSearchQuery("-in:trash").text).toBe("-in:trash");
    expect(parseSearchQuery("in:inbox").filters.trash).toBeUndefined();
  });

  it("isTrashScope: view=trash or in:trash", () => {
    expect(isTrashScope({ view: "trash" })).toBe(true);
    expect(isTrashScope({ view: "all", q: "foo in:trash" })).toBe(true);
    expect(isTrashScope({ view: "all", q: "trash" })).toBe(false);
    expect(isTrashScope({ view: "starred" })).toBe(false);
  });

  it("client helpers find and strip the token", () => {
    expect(isFilterToken("in:trash")).toBe(true);
    expect(hasTrashFilter("foo IN:trash")).toBe(true);
    expect(hasTrashFilter("trash")).toBe(false);
    expect(removeTrashFilter("foo in:trash is:unread")).toBe("foo is:unread");
  });

  it("parseListParams accepts view=trash", () => {
    expect(parseListParams({ view: "trash" }).view).toBe("trash");
  });
});

describe("helpers", () => {
  it("isIsoDate rejects impossible dates", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("26-02-01")).toBe(false);
  });

  it("textTerms splits phrases, negations and or", () => {
    expect(textTerms('"exact phrase" -spam foo or bar')).toEqual({
      terms: [
        { value: "exact phrase", negated: false },
        { value: "spam", negated: true },
        { value: "foo", negated: false },
        { value: "bar", negated: false },
      ],
      anyOf: true,
    });
  });

  it("escapeLike escapes wildcards", () => {
    expect(escapeLike("100%_a\\b")).toBe("100\\%\\_a\\\\b");
  });
});

describe("parseListParams", () => {
  it("applies defaults", () => {
    expect(parseListParams(new URLSearchParams())).toEqual({
      view: "all",
      attachments: false,
      page: 1,
      sync: true,
    });
  });

  it("parses the params listSearchParams writes", () => {
    const p = parseListParams(
      new URLSearchParams("view=unread&tag=signup&q=verify&range=7d&from=2026-01-01&to=2026-01-31&attachments=1&page=3&sync=0"),
    );
    expect(p).toEqual({
      view: "unread",
      tag: "signup",
      q: "verify",
      range: "7d",
      from: "2026-01-01",
      to: "2026-01-31",
      attachments: true,
      page: 3,
      sync: false,
    });
  });

  it("treats empty values as unset", () => {
    expect(parseListParams({ tag: "", q: " ", view: "" })).toMatchObject({ view: "all", tag: undefined, q: undefined });
  });

  it("rejects bad values", () => {
    expect(() => parseListParams({ view: "spam" })).toThrow();
    expect(() => parseListParams({ page: "0" })).toThrow();
    expect(() => parseListParams({ from: "2026-02-30" })).toThrow();
    expect(() => parseListParams({ range: "1y" })).toThrow();
    expect(() => parseListParams({ from: "2026-02-02", to: "2026-02-01" })).toThrow();
  });
});

describe("buildEmailWhere", () => {
  it("with no filters, only leaves out trashed emails", () => {
    expect(render(base)!.sql).toBe('"emails"."deleted_at" is null');
  });

  it("scopes to the namespace", () => {
    const q = render(base, { namespace: "abc12" })!;
    expect(q.sql).toBe('("emails"."namespace" = $1 and "emails"."deleted_at" is null)');
    expect(q.params).toEqual(["abc12"]);
  });

  it("every live view excludes trash", () => {
    for (const view of ["all", "unread", "starred"] as const) {
      expect(render({ ...base, view })!.sql).toContain('"emails"."deleted_at" is null');
    }
  });

  it("the trash view and in:trash show only trashed emails", () => {
    for (const q of [render({ ...base, view: "trash" })!, render({ ...base, q: "in:trash invoice" })!]) {
      expect(q.sql).toContain('"emails"."deleted_at" is not null');
      expect(q.sql).not.toContain('"emails"."deleted_at" is null');
    }
    expect(render({ ...base, q: "in:trash invoice" })!.params).toContain("invoice");
  });

  it("combines view, tag, attachments and inline filters", () => {
    const q = render({ ...base, view: "starred", tag: "signup", attachments: true, q: "is:unread -tag:spam" })!;
    expect(q.sql).toContain('"emails"."is_starred" = $');
    expect(q.sql).toContain('"emails"."tag" = $');
    expect(q.sql).toContain('"emails"."has_attachments" = $');
    expect(q.sql).toContain('"emails"."is_read" = $');
    expect(q.sql).toContain('"emails"."tag" not in');
    expect(q.params).toEqual(expect.arrayContaining(["signup", "spam", true, false]));
  });

  it("uses websearch_to_tsquery OR'd with ILIKE on sender and subject", () => {
    const q = render({ ...base, q: "@stripe.com" })!;
    expect(q.sql).toContain("websearch_to_tsquery('english'");
    expect(q.sql).toContain('"emails"."from_address" ilike');
    expect(q.sql).toContain('"emails"."from_name" ilike');
    expect(q.sql).toContain('"emails"."subject" ilike');
    expect(q.sql).toMatch(/@@ websearch_to_tsquery\('english', \$\d+\) or/);
    expect(q.params).toEqual(["@stripe.com", "%@stripe.com%", "%@stripe.com%", "%@stripe.com%"]);
  });

  it("excludes -terms from the partial branch too", () => {
    const q = render({ ...base, q: "invoice -stripe" })!;
    expect(q.sql).toContain("not (");
    expect(q.sql).toContain("plainto_tsquery('english'");
    expect(q.params).toEqual(expect.arrayContaining(["invoice -stripe", "%invoice%", "%stripe%", "stripe"]));
  });

  it("only full-text when the text has no positive terms", () => {
    const q = render({ ...base, q: "-newsletter" })!;
    expect(q.sql).not.toContain("ilike");
  });

  it("date ranges use the configured time zone and an inclusive to-day", () => {
    const q = render({ ...base, range: "today", from: "2026-01-01", to: "2026-01-31" }, { timeZone: "Europe/Berlin" })!;
    expect(q.sql).toContain("date_trunc('day', now() at time zone $1) at time zone $2");
    expect(q.sql).toContain('"emails"."received_at" <');
    expect(q.params).toEqual(["Europe/Berlin", "Europe/Berlin", "2026-01-01", 0, "Europe/Berlin", "2026-01-31", 1, "Europe/Berlin"]);
  });

  it("7d and 30d are relative to now()", () => {
    expect(render({ ...base, range: "7d" })!.sql).toContain("now() - interval '7 days'");
    expect(render({ ...base, range: "30d" })!.sql).toContain("now() - interval '30 days'");
  });
});
