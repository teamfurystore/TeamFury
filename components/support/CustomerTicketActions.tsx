"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lock, Loader2, RotateCcw, Trash2 } from "lucide-react";

interface CustomerTicketActionsProps {
  ticketCode: string;
  status: string;
}

export function CustomerTicketActions({ ticketCode, status }: CustomerTicketActionsProps) {
  const router = useRouter();
  const [loading, setLoading] = useState<"close" | "reopen" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isClosed = status === "Closed";
  const isResolved = status === "Resolved";

  async function handleClose() {
    if (!confirm("Are you sure you want to close this ticket? You can reopen it if you still require assistance.")) {
      return;
    }
    setLoading("close");
    setError(null);

    try {
      const res = await fetch(`/api/tickets/${ticketCode}/close`, { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Failed to close ticket.");
        setLoading(null);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while closing ticket.");
    } finally {
      setLoading(null);
    }
  }

  async function handleReopen() {
    setLoading("reopen");
    setError(null);

    try {
      const res = await fetch(`/api/tickets/${ticketCode}/reopen`, { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Failed to reopen ticket.");
        setLoading(null);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while reopening ticket.");
    } finally {
      setLoading(null);
    }
  }

  async function handleDelete() {
    if (
      !confirm(
        `Are you sure you want to permanently delete ticket ${ticketCode}? All messages and uploaded evidence will be erased from the database to save space.`
      )
    ) {
      return;
    }
    setLoading("delete");
    setError(null);

    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticketCode)}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Failed to delete ticket.");
        setLoading(null);
        return;
      }
      router.push("/support/tickets");
    } catch {
      setError("Network error while deleting ticket.");
      setLoading(null);
    }
  }

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-white/5">
      <div className="text-xs text-white/50">
        {error && <span className="text-red-400 font-medium">{error}</span>}
        {!error && isClosed && <span>This ticket is closed. You can delete it or reopen it if needed.</span>}
        {!error && isResolved && <span>Resolved by support. If satisfied, you can delete this ticket to free database space.</span>}
        {!error && !isClosed && !isResolved && <span>Issue resolved? You can close this ticket anytime.</span>}
      </div>

      <div className="flex flex-wrap items-center gap-2 self-end">
        {/* Reopen Button */}
        {(isClosed || isResolved) && (
          <button
            type="button"
            onClick={handleReopen}
            disabled={loading !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/20 bg-white/5 text-white/80 hover:text-white hover:bg-white/10 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
          >
            {loading === "reopen" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RotateCcw className="size-3.5 text-blue-400" />
            )}
            <span>Reopen Ticket</span>
          </button>
        )}

        {/* Delete Button (Only on Resolved or Closed tickets to free DB storage) */}
        {(isClosed || isResolved) && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={loading !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
          >
            {loading === "delete" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Trash2 className="size-3.5" />
            )}
            <span>Delete Ticket</span>
          </button>
        )}

        {/* Close Button */}
        {!isClosed && (
          <button
            type="button"
            onClick={handleClose}
            disabled={loading !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/10 bg-white/5 text-white/70 hover:text-white hover:border-red-500/40 hover:bg-red-500/10 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
          >
            {loading === "close" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Lock className="size-3.5 text-zinc-400" />
            )}
            <span>Close Ticket</span>
          </button>
        )}
      </div>
    </div>
  );
}
