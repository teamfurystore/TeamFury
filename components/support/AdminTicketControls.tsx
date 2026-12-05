"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Lock,
  Loader2,
  RotateCcw,
  Save,
  Trash2,
  UserCheck,
} from "lucide-react";

import {
  DEPARTMENTS,
  PRIORITIES,
  STATUSES,
  type SupportDepartment,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/constants";
import type { StaffMember } from "@/lib/types";

export function AdminTicketControls({
  ticketCode,
  status: initialStatus,
  priority: initialPriority,
  department: initialDepartment,
  assignedTo: initialAssignedTo,
  resolutionMessage: initialResolution,
  resolvedAt,
  staffList = [],
}: {
  ticketCode: string;
  status: TicketStatus;
  priority: TicketPriority;
  department?: string | null;
  assignedTo?: string | null;
  resolutionMessage: string | null;
  resolvedAt: string | null;
  staffList?: StaffMember[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState<TicketStatus>(initialStatus);
  const [priority, setPriority] = useState<TicketPriority>(initialPriority);
  const [department, setDepartment] = useState<string>(initialDepartment || "General Support");
  const [assignedTo, setAssignedTo] = useState<string>(initialAssignedTo || "");
  const [resolution, setResolution] = useState(initialResolution ?? "");

  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => setStatus(initialStatus), [initialStatus]);
  useEffect(() => setPriority(initialPriority), [initialPriority]);
  useEffect(() => setDepartment(initialDepartment || "General Support"), [initialDepartment]);
  useEffect(() => setAssignedTo(initialAssignedTo || ""), [initialAssignedTo]);
  useEffect(() => setResolution(initialResolution ?? ""), [initialResolution]);

  async function patch(payload: Record<string, unknown>, action: string) {
    setPending(action);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`/api/admin/tickets/${encodeURIComponent(ticketCode)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(data?.error ?? "Could not update the ticket.");
        setPending(null);
        return;
      }

      setNotice(action === "claim" ? "You have claimed this ticket! Customer notified." : "Ticket updated successfully.");
      setPending(null);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setPending(null);
    }
  }

  function handleClaim() {
    patch({ claim: true }, "claim");
  }

  function handleSaveAll() {
    const selectedStaff = staffList.find((s) => s.user_id === assignedTo);
    patch(
      {
        status,
        priority,
        department,
        assignedTo: assignedTo || null,
        assignedToName: selectedStaff ? selectedStaff.name : null,
        assignedToEmail: selectedStaff ? selectedStaff.email : null,
        resolutionMessage: resolution,
      },
      "save",
    );
  }

  async function handleDelete() {
    if (
      !confirm(
        `Are you sure you want to permanently delete ticket ${ticketCode}? This will remove all messages, uploaded evidence, and database records to save space.`
      )
    ) {
      return;
    }

    setPending("delete");
    setError(null);

    try {
      const response = await fetch(`/api/admin/tickets/${encodeURIComponent(ticketCode)}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(data?.error ?? "Could not delete ticket.");
        setPending(null);
        return;
      }

      router.push("/admin/tickets");
    } catch {
      setError("Network error deleting ticket.");
      setPending(null);
    }
  }

  const isClosed = status === "Closed";

  const selectStyle =
    "w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-red-500/60 transition-colors";

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-white/10">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">
          Ticket Management
        </h2>
        {resolvedAt ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
            <CheckCircle2 className="size-3" />
            Resolved
          </span>
        ) : isClosed ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/40 bg-white/5 border border-white/10 px-2.5 py-0.5 rounded-full">
            <Lock className="size-3" />
            Closed
          </span>
        ) : null}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3 text-xs text-emerald-300">
          <Check className="size-4 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {/* Claim Button */}
      <button
        type="button"
        onClick={handleClaim}
        disabled={pending !== null}
        className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs shadow-md shadow-red-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
      >
        {pending === "claim" ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <UserCheck className="size-4" />
        )}
        <span>{assignedTo ? "Re-Claim This Ticket" : "Claim This Ticket"}</span>
      </button>

      <div className="space-y-3.5 text-xs">
        {/* Status */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-white/60">
            Current Status
          </label>
          <select
            className={selectStyle}
            value={status}
            onChange={(e) => setStatus(e.target.value as TicketStatus)}
          >
            {STATUSES.map((option) => (
              <option key={option} value={option} className="bg-[#18181b]">
                {option}
              </option>
            ))}
          </select>
        </div>

        {/* Priority */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-white/60">
            Priority Level
          </label>
          <select
            className={selectStyle}
            value={priority}
            onChange={(e) => setPriority(e.target.value as TicketPriority)}
          >
            {PRIORITIES.map((option) => (
              <option key={option} value={option} className="bg-[#18181b]">
                {option}
              </option>
            ))}
          </select>
        </div>

        {/* Department Transfer */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-white/60 flex items-center gap-1">
            <Building2 className="size-3 text-white/40" />
            <span>Assigned Department</span>
          </label>
          <select
            className={selectStyle}
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          >
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept} className="bg-[#18181b]">
                {dept}
              </option>
            ))}
          </select>
        </div>

        {/* Staff Assignment */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-white/60 flex items-center gap-1">
            <UserCheck className="size-3 text-white/40" />
            <span>Assigned Specialist</span>
          </label>
          <select
            className={selectStyle}
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
          >
            <option value="" className="bg-[#18181b]">Unassigned Queue</option>
            {staffList.map((staff) => (
              <option key={staff.id} value={staff.user_id} className="bg-[#18181b]">
                {staff.name} ({staff.department})
              </option>
            ))}
          </select>
        </div>

        {/* Resolution Notes */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-white/60">
            Resolution Summary
          </label>
          <textarea
            className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-red-500/60 min-h-[75px] resize-none"
            value={resolution}
            maxLength={3000}
            onChange={(e) => setResolution(e.target.value)}
            placeholder="Official resolution summary (emailed to customer upon resolution)..."
          />
        </div>

        {/* Save Changes Button */}
        <button
          type="button"
          onClick={handleSaveAll}
          disabled={pending !== null}
          className="w-full py-2.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white font-semibold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {pending === "save" ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Save className="size-3.5" />
          )}
          <span>Save Configuration</span>
        </button>

        {/* Quick Action Shortcuts */}
        <div className="pt-2 border-t border-white/10 space-y-2">
          {resolvedAt || isClosed ? (
            <button
              type="button"
              onClick={() =>
                patch(
                  { status: "Open", priority, resolutionMessage: "" },
                  "reopen",
                )
              }
              disabled={pending !== null}
              className="w-full py-2 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-300 hover:bg-blue-500/20 font-semibold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {pending === "reopen" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RotateCcw className="size-3.5" />
              )}
              <span>Reopen Ticket</span>
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  patch(
                    {
                      status: "Resolved",
                      priority,
                      resolutionMessage: resolution || "Issue resolved by support specialist.",
                    },
                    "resolve",
                  )
                }
                disabled={pending !== null}
                className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {pending === "resolve" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3.5" />
                )}
                <span>Resolve</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  patch(
                    { status: "Closed", priority },
                    "close",
                  )
                }
                disabled={pending !== null}
                className="py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white/80 hover:text-white font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {pending === "close" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Lock className="size-3.5" />
                )}
                <span>Close</span>
              </button>
            </div>
          )}

          {/* Delete Ticket (Purge database & storage attachments) */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleDelete}
              disabled={pending !== null}
              className="w-full py-2 rounded-xl border border-red-500/25 bg-red-500/10 hover:bg-red-500/20 text-red-300 font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {pending === "delete" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
              <span>Delete Ticket (Purge Data)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
