import {
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Lock,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  UserCheck,
} from "lucide-react";

import type { TicketActivityLog } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

interface TicketActivityLogTimelineProps {
  logs: TicketActivityLog[];
}

function getActionIcon(action: string) {
  switch (action) {
    case "created":
      return <Clock className="size-3.5 text-sky-400" />;
    case "status_change":
      return <ArrowRightLeft className="size-3.5 text-blue-400" />;
    case "priority_change":
      return <ShieldAlert className="size-3.5 text-amber-400" />;
    case "assigned":
    case "unassigned":
      return <UserCheck className="size-3.5 text-purple-400" />;
    case "department_transfer":
      return <ArrowRightLeft className="size-3.5 text-indigo-400" />;
    case "resolved":
      return <CheckCircle2 className="size-3.5 text-emerald-400" />;
    case "closed":
      return <Lock className="size-3.5 text-zinc-400" />;
    case "reopened":
      return <RotateCcw className="size-3.5 text-amber-400" />;
    default:
      return <MessageSquare className="size-3.5 text-zinc-400" />;
  }
}

export function TicketActivityLogTimeline({ logs }: TicketActivityLogTimelineProps) {
  if (!logs || logs.length === 0) {
    return (
      <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-5 text-center text-xs text-white/40">
        No activity logs recorded yet.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">
          Activity & Audit Log
        </h2>
        <span className="text-xs text-white/40">
          {logs.length} event{logs.length > 1 ? "s" : ""}
        </span>
      </div>

      <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-[1px] before:bg-white/10">
        {logs.map((log) => (
          <div key={log.id} className="relative group text-xs">
            {/* Dot / Icon */}
            <div className="absolute -left-6 top-0 grid size-5 place-items-center rounded-full bg-[#181824] border border-white/10">
              {getActionIcon(log.action)}
            </div>

            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">
                  {log.actor_name || "System"}
                </span>
                <span className="text-[10px] text-zinc-500 uppercase font-mono px-1.5 py-0.2 rounded bg-white/5">
                  {log.actor_role}
                </span>
                <span className="text-[10px] text-zinc-500 font-mono ml-auto">
                  {formatDateTime(log.created_at)}
                </span>
              </div>

              {log.notes && (
                <p className="text-zinc-300 mt-0.5 leading-relaxed">
                  {log.notes}
                </p>
              )}

              {log.old_value && log.new_value && (
                <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
                  <span className="line-through text-zinc-600">{log.old_value}</span>
                  <span>&rarr;</span>
                  <span className="text-red-400 font-semibold">{log.new_value}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

