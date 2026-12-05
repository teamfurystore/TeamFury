"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  LockKeyhole,
  RotateCcw,
  Send,
  X,
} from "lucide-react";

import {
  ALLOWED_IMAGE_TYPES,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
} from "@/lib/constants";
import { formatFileSize } from "@/lib/utils";

interface PendingImage {
  file: File;
  url: string;
}

export function ReplyForm({
  ticketCode,
  closed,
  resolved,
}: {
  ticketCode: string;
  closed: boolean;
  resolved: boolean;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [body, setBody] = useState("");
  const [images, setImages] = useState<PendingImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (closed) {
    return (
      <div className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-white/60">
        <LockKeyhole className="mt-0.5 size-5 shrink-0 text-white/40" />
        <div>
          <p className="font-bold text-white text-sm">Ticket Closed</p>
          <p className="mt-1 text-xs text-white/50 leading-relaxed">
            This ticket is closed. If you still need help, open a new ticket and reference <span className="text-red-400 font-mono">#{ticketCode}</span>.
          </p>
        </div>
      </div>
    );
  }

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(event.target.files ?? []);
    setFileError(null);
    const accepted: PendingImage[] = [];

    for (const file of incoming) {
      if (images.length + accepted.length >= MAX_ATTACHMENTS) {
        setFileError(`Max ${MAX_ATTACHMENTS} images per reply.`);
        break;
      }
      if (!ALLOWED_IMAGE_TYPES[file.type]) {
        setFileError("Only JPG, PNG, WEBP, and GIF images are allowed.");
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFileError(`"${file.name}" is larger than 5 MB.`);
        continue;
      }
      accepted.push({ file, url: URL.createObjectURL(file) });
    }

    setImages((current) => [...current, ...accepted]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeImage(index: number) {
    setImages((current) => {
      const target = current[index];
      if (target) URL.revokeObjectURL(target.url);
      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !body.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      const payload = new FormData();
      payload.set("body", body.trim());
      images.forEach((image) => payload.append("attachments", image.file));

      const response = await fetch(
        `/api/tickets/${encodeURIComponent(ticketCode)}/messages`,
        {
          method: "POST",
          body: payload,
        },
      );
      const data = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(data?.error ?? "Could not send your reply. Please try again.");
        setSubmitting(false);
        return;
      }

      setBody("");
      images.forEach((image) => URL.revokeObjectURL(image.url));
      setImages([]);
      setSubmitting(false);
      router.refresh();
    } catch {
      setError("Network interruption. Please check your connection.");
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col gap-4"
    >
      <h3 className="text-sm font-bold text-white">Reply to Staff</h3>

      {resolved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
          <RotateCcw className="size-4 shrink-0 text-emerald-400" />
          <span>
            This ticket is currently marked as <strong>Resolved</strong>. Sending a reply will reopen it.
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="relative">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Type your reply to Team Fury staff..."
          rows={4}
          maxLength={5000}
          required
          className="bg-white/5 border border-white/10 rounded-xl p-4 text-sm text-white placeholder-white/30 focus:outline-none focus:border-red-500/60 transition-colors w-full resize-none"
        />
        <div className="absolute right-3 bottom-3 text-[10px] text-white/30">
          {body.length}/5000
        </div>
      </div>

      {images.length > 0 && (
        <div className="flex flex-wrap gap-2.5">
          {images.map((image, index) => (
            <div
              key={image.url}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2 pr-3 text-xs"
            >
              <img
                src={image.url}
                alt="Upload preview"
                className="size-10 rounded-lg object-cover"
              />
              <div className="min-w-0 max-w-[130px]">
                <p className="truncate font-semibold text-white text-xs">{image.file.name}</p>
                <p className="text-[10px] text-white/40">{formatFileSize(image.file.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => removeImage(index)}
                className="rounded-lg p-1 text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {fileError && (
        <p className="text-xs text-red-400 flex items-center gap-1">
          <AlertCircle className="size-3.5" />
          {fileError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5">
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            onChange={addFiles}
            className="hidden"
            id="ticket-reply-images"
          />
          <label
            htmlFor="ticket-reply-images"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:text-white hover:border-white/30 transition-colors cursor-pointer"
          >
            <ImagePlus className="size-3.5 text-red-400" />
            <span>Attach Images</span>
            {images.length > 0 && (
              <span className="bg-red-600 text-white rounded-full px-1.5 py-0.2 text-[10px]">
                {images.length}/{MAX_ATTACHMENTS}
              </span>
            )}
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting || !body.trim()}
          className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-6 rounded-full transition-all hover:scale-105 active:scale-95 shadow-md shadow-red-500/30 text-xs sm:text-sm cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Send className="size-4" />
              Send Reply
            </>
          )}
        </button>
      </div>
    </form>
  );
}
