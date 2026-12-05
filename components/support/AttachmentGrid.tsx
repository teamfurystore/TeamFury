/* eslint-disable @next/next/no-img-element */
import { ExternalLink, ImageOff, Eye } from "lucide-react";
import type { Attachment, MessageWithUrls } from "@/lib/types";
import { formatFileSize } from "@/lib/utils";

export function AttachmentGrid({
  attachments,
  urls,
}: {
  attachments: Attachment[];
  urls: MessageWithUrls["attachmentUrls"];
}) {
  if (attachments.length === 0) return null;

  return (
    <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {attachments.map((attachment, index) => {
        const signedUrl = urls[index]?.url;

        return (
          <a
            key={attachment.path}
            href={signedUrl ?? undefined}
            target="_blank"
            rel="noreferrer noopener"
            className="group relative block overflow-hidden rounded-xl border border-white/10 bg-[#16161d] transition-all hover:border-red-500/50 hover:shadow-[0_0_15px_rgba(239,68,68,0.2)]"
          >
            {signedUrl ? (
              <div className="relative h-28 sm:h-32 w-full overflow-hidden bg-black/40">
                <img
                  src={signedUrl}
                  alt={attachment.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-semibold backdrop-blur-[2px]">
                  <Eye className="size-4 text-red-400" />
                  <span>View Proof</span>
                </div>
              </div>
            ) : (
              <div className="flex h-28 sm:h-32 w-full flex-col items-center justify-center gap-1.5 text-zinc-500 bg-white/[0.02]">
                <ImageOff className="size-6 text-zinc-600" />
                <span className="text-[11px] font-mono">Link Expired</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-1.5 border-t border-white/5 bg-[#121218] px-2.5 py-2">
              <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-zinc-300">
                {attachment.name}
              </span>
              <span className="shrink-0 text-[10px] font-mono text-zinc-500">
                {formatFileSize(attachment.size)}
              </span>
              {signedUrl ? (
                <ExternalLink className="size-3 shrink-0 text-zinc-500 transition-colors group-hover:text-red-400" />
              ) : null}
            </div>
          </a>
        );
      })}
    </div>
  );
}

