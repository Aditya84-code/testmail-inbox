import { describe, expect, it } from "vitest";
import {
  addCounts,
  applyTagDelta,
  nextAfterRemoval,
  reinsertIntoList,
  removeFromList,
  trashCountDelta,
  withoutTombstoned,
} from "@/lib/trash";
import type { EmailSummary } from "@/lib/types";

const email = (id: string, over: Partial<EmailSummary> = {}): EmailSummary => ({
  id,
  tag: "signup",
  receivedAt: "2026-01-01T00:00:00.000Z",
  fromName: null,
  fromAddress: "a@b.c",
  subject: id,
  snippet: "",
  hasAttachments: false,
  isRead: true,
  isStarred: false,
  deletedAt: null,
  ...over,
});

describe("withoutTombstoned", () => {
  it("drops tombstoned ids and keeps order", () => {
    const rows = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(withoutTombstoned(rows, ["b"])).toEqual([{ id: "a" }, { id: "c" }]);
    expect(withoutTombstoned(rows, [])).toBe(rows);
  });
});

describe("nextAfterRemoval", () => {
  const ids = ["a", "b", "c", "d"];
  it("picks the next remaining email after the anchor", () => {
    expect(nextAfterRemoval(ids, new Set(["b"]), "b")).toBe("c");
    expect(nextAfterRemoval(ids, new Set(["b", "c"]), "b")).toBe("d");
  });
  it("falls back to the previous one at the end, then null", () => {
    expect(nextAfterRemoval(ids, new Set(["d"]), "d")).toBe("c");
    expect(nextAfterRemoval(ids, new Set(ids), "b")).toBeNull();
  });
  it("without an anchor, the first remaining", () => {
    expect(nextAfterRemoval(ids, new Set(["a"]), null)).toBe("b");
  });
});

describe("removeFromList / reinsertIntoList", () => {
  const list = { emails: [email("a"), email("b"), email("c")], total: 10 };
  it("removes ids, lowers total, and reinserts at the old positions", () => {
    const { data, removed } = removeFromList(list, new Set(["a", "c"]));
    expect(data.emails.map((e) => e.id)).toEqual(["b"]);
    expect(data.total).toBe(8);
    expect(removed.map((r) => r.index)).toEqual([0, 2]);
    const back = reinsertIntoList(data, removed, { deletedAt: null });
    expect(back.emails.map((e) => e.id)).toEqual(["a", "b", "c"]);
    expect(back.total).toBe(10);
  });
  it("does not duplicate an email that is already back", () => {
    const { removed } = removeFromList(list, new Set(["a"]));
    expect(reinsertIntoList(list, removed)).toBe(list);
  });
  it("returns the same object when nothing matches", () => {
    expect(removeFromList(list, new Set(["z"])).data).toBe(list);
  });
});

describe("trashCountDelta", () => {
  const live = [email("a", { isRead: false }), email("b", { isStarred: true, tag: "reset" })];
  it("moving to trash lowers live counts and raises trash", () => {
    const d = trashCountDelta(live, true);
    expect(d.counts).toEqual({ all: -2, unread: -1, starred: -1, trash: 2 });
    expect(d.tags.get("signup")).toEqual({ count: -1, unread: -1 });
    expect(d.tags.get("reset")).toEqual({ count: -1, unread: 0 });
  });
  it("restoring is the reverse; emails already in place are ignored", () => {
    const trashed = live.map((e) => ({ ...e, deletedAt: "2026-01-02T00:00:00.000Z" }));
    expect(trashCountDelta(trashed, false).counts).toEqual({ all: 2, unread: 1, starred: 1, trash: -2 });
    expect(trashCountDelta(trashed, true).counts).toEqual({ all: 0, unread: 0, starred: 0, trash: 0 });
  });
  it("addCounts clamps at zero; applyTagDelta drops emptied tags", () => {
    expect(addCounts({ all: 1, unread: 0, starred: 0, trash: 0 }, { all: -2, unread: -1, starred: 0, trash: 2 })).toEqual({
      all: 0,
      unread: 0,
      starred: 0,
      trash: 2,
    });
    const tags = [
      { tag: "signup", count: 1, unread: 1 },
      { tag: "reset", count: 5, unread: 0 },
    ];
    expect(applyTagDelta(tags, trashCountDelta(live, true).tags)).toEqual([{ tag: "reset", count: 4, unread: 0 }]);
  });
});
