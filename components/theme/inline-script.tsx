"use client";

/**
 * A <script> that runs once during HTML parsing. On the client it renders as
 * text/plain, which avoids React's "script tag while rendering" warning in dev.
 * suppressHydrationWarning covers the type mismatch. See
 * node_modules/next/dist/docs/app/guides/preventing-flash-before-hydration.md.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
