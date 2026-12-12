// Helpers for the `q` search string. The server parses inline filters
// (is:unread, has:attachment, tag:NAME, after:YYYY-MM-DD, in:trash, ...). The UI only needs
// to split them out for chips and to add or remove one.

const TOKEN_RE = /-?(?:[a-z]+:)?"[^"]*"?|\S+/gi;
const FILTER_RE = /^-?(is|has|tag|after|before|in):\S/i;

export function tokenize(q: string): string[] {
  return q.match(TOKEN_RE) ?? [];
}

export function isFilterToken(token: string): boolean {
  return FILTER_RE.test(token);
}

/** Inline filter tokens, in order. */
export function filterTokens(q: string): string[] {
  return tokenize(q).filter(isFilterToken);
}

/** The free-text part of q (everything that is not an inline filter). */
export function freeText(q: string): string {
  return tokenize(q)
    .filter((t) => !isFilterToken(t))
    .join(" ");
}

export function removeFilterToken(q: string, token: string): string {
  const tokens = tokenize(q);
  const i = tokens.findIndex((t) => t.toLowerCase() === token.toLowerCase());
  if (i >= 0) tokens.splice(i, 1);
  return tokens.join(" ");
}

export function removeFreeText(q: string): string {
  return filterTokens(q).join(" ");
}

/** True when q holds the in:trash filter (the client shows it as the trash view). */
export function hasTrashFilter(q: string): boolean {
  return filterTokens(q).some((t) => t.toLowerCase() === "in:trash");
}

/** q without any in:trash token. */
export function removeTrashFilter(q: string): string {
  return tokenize(q)
    .filter((t) => t.toLowerCase() !== "in:trash")
    .join(" ");
}

export function addFilterToken(q: string, token: string): string {
  const tokens = tokenize(q);
  if (tokens.some((t) => t.toLowerCase() === token.toLowerCase())) return tokens.join(" ");
  return [...tokens, token].join(" ");
}

/** Words to highlight in search results (no operators, quotes or exclusions). */
export function highlightTerms(q: string): string[] {
  return tokenize(freeText(q))
    .filter((t) => !t.startsWith("-") && t.toLowerCase() !== "or")
    .map((t) => t.replace(/"/g, "").trim())
    .flatMap((t) => (t.includes(" ") ? [t, ...t.split(/\s+/)] : [t]))
    .filter((t) => t.length > 0);
}

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
