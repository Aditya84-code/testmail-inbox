import { File, FileArchive, FileImage, FileText, type LucideIcon } from "lucide-react";
import { formatBytes } from "@/lib/format";
import type { Attachment } from "@/lib/types";

function iconFor(a: Attachment): LucideIcon {
  const t = a.contentType ?? "";
  const name = a.filename.toLowerCase();
  if (t.startsWith("image/")) return FileImage;
  if (t.includes("pdf") || t.startsWith("text/") || /\.(pdf|txt|csv|md|docx?)$/.test(name)) return FileText;
  if (t.includes("zip") || t.includes("compressed") || /\.(zip|gz|tar|rar|7z)$/.test(name)) return FileArchive;
  return File;
}

export function AttachmentList({ attachments }: { attachments: Attachment[] }) {
  if (attachments.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Attachments">
      {attachments.map((a, i) => {
        const Icon = iconFor(a);
        const usable = !a.expired && !!a.downloadUrl;
        const inner = (
          <>
            <Icon size={16} strokeWidth={1.5} className="text-ink-muted shrink-0" />
            <span className="flex min-w-0 flex-col">
              <span className={usable ? "text-row text-ink truncate" : "text-row text-ink-muted truncate"}>{a.filename}</span>
              <span className="text-mono-sm text-ink-subtle">
                {usable ? (a.size != null ? formatBytes(a.size) : (a.contentType ?? "file")) : "Expired at testmail"}
              </span>
            </span>
          </>
        );
        return (
          <li key={`${a.filename}-${i}`} className="max-w-[260px] min-w-0">
            {usable ? (
              <a
                href={a.downloadUrl!}
                target="_blank"
                rel="noopener noreferrer"
                download={a.filename}
                aria-label={`Download ${a.filename}${a.size != null ? `, ${formatBytes(a.size)}` : ""}`}
                className="bg-surface-2 border-hairline hover:border-hairline-strong flex items-center gap-2 rounded-md border px-3 py-2 transition-console"
              >
                {inner}
              </a>
            ) : (
              <div
                aria-disabled
                title="The download link expired when testmail deleted this email"
                className="bg-surface-2 border-hairline flex cursor-not-allowed items-center gap-2 rounded-md border px-3 py-2 opacity-70"
              >
                {inner}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
