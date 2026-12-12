"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { addHook, removeHook, sanitize } from "isomorphic-dompurify";
import type { ElementHook } from "isomorphic-dompurify";

const linkHook: ElementHook = (node) => {
  if (node.nodeName === "A" || node.nodeName === "AREA") {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  }
};

const HEAD = [
  '<meta charset="utf-8">',
  // Scripts can't run in the sandbox anyway; this is a second lock.
  "<meta http-equiv=\"Content-Security-Policy\" content=\"script-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'\">",
  '<meta name="referrer" content="no-referrer">',
  '<base target="_blank">',
  "<style>html{background:#fff;color-scheme:light}body{margin:0;padding:24px;color:#111;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;font-size:14px;line-height:1.5;overflow-wrap:break-word}img{max-width:100%;height:auto}table{max-width:100%}</style>",
].join("");

/** Sanitise an email's HTML into a full srcdoc document. */
export function buildSrcDoc(html: string): string {
  addHook("afterSanitizeAttributes", linkHook);
  let clean: string;
  try {
    clean = sanitize(html, {
      WHOLE_DOCUMENT: true,
      ADD_ATTR: ["target"],
      FORBID_TAGS: ["base", "meta", "link", "form", "input", "button", "textarea", "select", "iframe", "frame", "object", "embed"],
      FORBID_ATTR: ["srcdoc", "formaction"],
    });
  } finally {
    removeHook("afterSanitizeAttributes", linkHook);
  }
  if (/<head[^>]*>/i.test(clean)) return `<!DOCTYPE html>${clean.replace(/<head([^>]*)>/i, `<head$1>${HEAD}`)}`;
  return `<!DOCTYPE html><html><head>${HEAD}</head><body>${clean}</body></html>`;
}

/**
 * Rendered HTML email on paper. Sandboxed without allow-same-origin or allow-scripts,
 * so the parent cannot measure the content: the frame fills the pane and scrolls itself.
 */
export function EmailFrame({ html, title }: { html: string; title: string }) {
  const srcDoc = buildSrcDoc(html);
  // Fades in once the document has loaded, instead of popping in.
  const [loaded, setLoaded] = useState(false);
  return (
    <iframe
      title={`Email: ${title}`}
      sandbox="allow-popups allow-popups-to-escape-sandbox"
      srcDoc={srcDoc}
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      className={cn(
        "bg-paper border-hairline block h-full min-h-[400px] w-full rounded-md border transition-opacity duration-(--motion-base) ease-(--ease)",
        loaded ? "opacity-100" : "opacity-0",
      )}
    />
  );
}
