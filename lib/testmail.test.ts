import { describe, expect, it } from "vitest";
import { mapTestmailEmail, parseFromHeader } from "./testmail";

describe("parseFromHeader", () => {
  it("parses Name <addr>", () => {
    expect(parseFromHeader('"Acme Bot" <no-reply@acme.com>')).toEqual({ name: "Acme Bot", address: "no-reply@acme.com" });
  });
  it("parses bare and bracket-only addresses", () => {
    expect(parseFromHeader("a@b.com")).toEqual({ name: null, address: "a@b.com" });
    expect(parseFromHeader("<a@b.com>")).toEqual({ name: null, address: "a@b.com" });
  });
  it("returns null for empty", () => {
    expect(parseFromHeader("")).toBeNull();
    expect(parseFromHeader(undefined)).toBeNull();
  });
});

describe("mapTestmailEmail", () => {
  const raw = {
    id: "e1",
    tag: "signup",
    timestamp: 1700000000000,
    from: "Fallback <f@x.com>",
    from_parsed: [{ name: "Acme", address: "no-reply@acme.com" }],
    to_parsed: [{ name: "", address: "ns.signup@inbox.testmail.app" }],
    cc_parsed: [{ name: "Bob", address: "bob@x.com" }],
    subject: "Verify",
    text: "hi",
    html: "<p>hi</p>",
    attachments: [{ filename: "a.pdf", contentType: "application/pdf", size: 10, downloadUrl: "https://dl/a" }],
    extra: 1,
  };
  it("maps all fields", () => {
    const r = mapTestmailEmail(raw, "ns");
    expect(r).toMatchObject({
      id: "e1", namespace: "ns", tag: "signup", fromName: "Acme", fromAddress: "no-reply@acme.com",
      toAddresses: [{ name: null, address: "ns.signup@inbox.testmail.app" }],
      ccAddresses: [{ name: "Bob", address: "bob@x.com" }],
      subject: "Verify", textBody: "hi", htmlBody: "<p>hi</p>", hasAttachments: true,
      attachments: [{ filename: "a.pdf", contentType: "application/pdf", size: 10, downloadUrl: "https://dl/a", expired: false }],
    });
    expect(r.receivedAt).toEqual(new Date(1700000000000));
    expect(r.raw).toBe(raw);
  });
  it("falls back to the from header and tolerates missing fields", () => {
    const r = mapTestmailEmail({ id: "e2", timestamp: 5, from: "Zed <z@z.com>" }, "ns");
    expect(r).toMatchObject({ fromName: "Zed", fromAddress: "z@z.com", tag: "", subject: "", hasAttachments: false, toAddresses: [], textBody: null });
  });
  it("rejects an email without id", () => {
    expect(() => mapTestmailEmail({ timestamp: 1 }, "ns")).toThrow();
  });
});
