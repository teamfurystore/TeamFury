import { EyeOff, ShieldAlert, ShieldCheck } from "lucide-react";
import { AttachmentGrid } from "@/components/support/AttachmentGrid";
import type { MessageWithUrls } from "@/lib/types";
import { cn, formatDateTime, initials } from "@/lib/utils";

function MessageItem({ message }: { message: MessageWithUrls }) {
  const isAdmin = message.author_role === "admin";
  const isInternal = message.is_internal;
  const name = isAdmin ? message.author_name || "TEAM FURY SUPPORT" : message.author_name || "Agent";

  return (
    <article
      className={cn(
        "rounded-2xl border p-5 transition-all flex flex-col gap-3",
        isInternal
          ? "border-amber-500/30 bg-amber-600/10"
          : isAdmin
            ? "border-red-500/30 bg-red-600/10 shadow-md shadow-red-500/5"
            : "border-white/10 bg-white/5",
      )}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        {isAdmin ? (
          <div className="grid size-8 place-items-center rounded-full bg-red-600 text-white font-extrabold text-xs shadow-md shadow-red-500/40">
            TF
          </div>
        ) : (
          <div className="grid size-8 place-items-center rounded-full bg-white/10 text-white font-semibold text-xs">
            {initials(message.author_name || "Agent")}
          </div>
        )}

        <div className="flex items-center gap-2">
          <span
            className={cn(
              "text-sm font-bold",
              isAdmin ? "text-red-400" : "text-white",
            )}
          >
            {name}
          </span>

          {isAdmin && !isInternal && (
            <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-300 uppercase">
              <ShieldCheck className="size-3 text-red-400" />
              Staff
            </span>
          )}

          {isInternal && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 uppercase">
              <EyeOff className="size-3 text-amber-400" />
              Staff Note Only
            </span>
          )}
        </div>

        <time
          dateTime={message.created_at}
          className="ml-auto text-xs text-white/40"
          title={formatDateTime(message.created_at)}
        >
          {formatDateTime(message.created_at)}
        </time>
      </div>

      <div className="pl-0 sm:pl-10">
        <p className="text-sm leading-relaxed whitespace-pre-wrap text-white/90">
          {message.body}
        </p>

        {isInternal && (
          <p className="mt-3 border-t border-amber-500/20 pt-2 text-xs text-amber-300/80 flex items-center gap-1.5">
            <ShieldAlert className="size-3.5 shrink-0" />
            Internal note: this message is only visible to Team Fury staff.
          </p>
        )}

        <AttachmentGrid
          attachments={message.attachments ?? []}
          urls={message.attachmentUrls}
        />
      </div>
    </article>
  );
}

export function TicketConversation({ messages }: { messages: MessageWithUrls[] }) {
  if (messages.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 px-4 py-12 text-center text-xs text-white/40">
        No messages logged yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {messages.map((message) => (
        <MessageItem key={message.id} message={message} />
      ))}
    </div>
  );
}
