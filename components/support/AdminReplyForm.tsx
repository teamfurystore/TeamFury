"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  EyeOff,
  ImagePlus,
  Loader2,
  LockKeyhole,
  MessageSquare,
  Send,
  X,
} from "lucide-react";

import {
  ALLOWED_IMAGE_TYPES,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
} from "@/lib/constants";
import { cn, formatFileSize } from "@/lib/utils";

interface PendingImage {
  file: File;
  url: string;
}

export function AdminReplyForm({
  ticketCode,
  closed,
}: {
  ticketCode: string;
  closed: boolean;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [internal, setInternal] = useState(closed);
  const [body, setBody] = useState("");
  const [images, setImages] = useState<PendingImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(event.target.files ?? []);
    setFileError(null);
    const accepted: PendingImage[] = [];

    for (const file of incoming) {
      if (images.length + accepted.length >= MAX_ATTACHMENTS) {
        setFileError(`Up to ${MAX_ATTACHMENTS} images per message.`);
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
      const form = new FormData();
      form.set("body", body);
      form.set("isInternal", internal ? "true" : "false");
      images.forEach((image) => form.append("attachments", image.file));

      const response = await fetch(
        `/api/admin/tickets/${encodeURIComponent(ticketCode)}/messages`,
        { method: "POST", body: form },
      );

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? "Could not post the message. Please try again.");
        setSubmitting(false);
        return;
      }

      images.forEach((image) => URL.revokeObjectURL(image.url));
      setImages([]);
      setBody("");
      setSubmitting(false);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden backdrop-blur-sm">
      <div className="flex items-center gap-1.5 border-b border-white/10 bg-white/[0.02] p-2">
        <button
          type="button"
          onClick={() => setInternal(false)}
          disabled={closed}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold transition",
            !internal
              ? "bg-red-500/15 text-red-300"
              : "text-zinc-500 hover:bg-zinc-800/70 hover:text-zinc-300",
            closed && "cursor-not-allowed opacity-40",
          )}
        >
          <MessageSquare className="size-3.5" />
          Reply to player
        </button>
        <button
          type="button"
          onClick={() => setInternal(true)}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold transition",
            internal
              ? "bg-amber-500/15 text-amber-300"
              : "text-zinc-500 hover:bg-zinc-800/70 hover:text-zinc-300",
          )}
        >
          <EyeOff className="size-3.5" />
          Internal note
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-3 sm:p-4">
        {closed && !internal ? (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-[11px] text-zinc-400">
            <LockKeyhole className="size-3.5" />
            Ticket is closed. Reopen it to reply to the player, or leave an internal note.
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="mb-3 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] text-red-200"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            {error}
          </div>
        ) : null}

        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder={
            internal
              ? "Internal note for other admins. The player will never see this."
              : "Reply to the player..."
          }
          maxLength={5000}
          className={cn(
            "max-h-72 min-h-[110px] w-full resize-y rounded-xl border bg-zinc-900/60 px-3.5 py-3 text-sm leading-relaxed outline-none transition placeholder:text-zinc-600",
            internal
              ? "border-amber-500/20 text-amber-50 focus:border-amber-500/40 focus:ring-2 focus:ring-amber-500/10"
              : "border-zinc-800 text-zinc-100 focus:border-red-500/50 focus:ring-2 focus:ring-red-500/10",
          )}
        />

        {images.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {images.map((image, index) => (
              <div
                key={image.url}
                className="relative w-28 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-900"
              >
                <img src={image.url} alt={image.file.name} className="h-16 w-full object-cover" />
                <p className="truncate px-1.5 py-1 text-[9px] text-zinc-500">
                  {formatFileSize(image.file.size)}
                </p>
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-black/75 text-zinc-300 hover:text-red-400"
                  aria-label={`Remove ${image.file.name}`}
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {fileError ? (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-300">
            <AlertCircle className="size-3.5" />
            {fileError}
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="sr-only"
              onChange={addFiles}
              aria-label="Attach images"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={images.length >= MAX_ATTACHMENTS}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 transition hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ImagePlus className="size-3.5" />
              Attach image
            </button>
            <span className="text-[10px] text-zinc-600">{body.length}/5000</span>
          </div>

          <button
            type="submit"
            disabled={submitting || !body.trim() || (closed && !internal)}
            className={cn(
              "px-3.5 py-2 text-xs",
              internal ? "btn-ghost border-amber-500/30 text-amber-200" : "btn-primary",
            )}
          >
            {submitting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : internal ? (
              <EyeOff className="size-3.5" />
            ) : (
              <Send className="size-3.5" />
            )}
            {submitting ? "Posting..." : internal ? "Save internal note" : "Send reply"}
          </button>
        </div>

        <p className="mt-2 text-[10px] text-zinc-600">
          {internal
            ? "Internal notes are visible to admins only and trigger no player notification."
            : "The player gets a bell notification and a queued email."}
        </p>
      </form>
    </div>
  );
}
