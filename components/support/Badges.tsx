import { Circle, Flame, Signal, AlertTriangle, CheckCircle2, Clock, UserCheck } from "lucide-react";
import {
  PRIORITY_STYLES,
  STATUS_STYLES,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

const STATUS_CONFIG: Record<string, { dot: string; glow: string; icon?: typeof Clock }> = {
  Open: {
    dot: "bg-sky-400",
    glow: "shadow-[0_0_8px_rgba(56,189,248,0.6)]",
    icon: Clock,
  },
  "In Progress": {
    dot: "bg-amber-400 animate-pulse",
    glow: "shadow-[0_0_8px_rgba(251,191,36,0.6)]",
    icon: Clock,
  },
  "Waiting for Customer": {
    dot: "bg-purple-400",
    glow: "shadow-[0_0_8px_rgba(192,132,252,0.6)]",
    icon: UserCheck,
  },
  "Waiting for Support": {
    dot: "bg-blue-400 animate-pulse",
    glow: "shadow-[0_0_8px_rgba(96,165,250,0.6)]",
    icon: Clock,
  },
  "Awaiting User": {
    dot: "bg-purple-400",
    glow: "shadow-[0_0_8px_rgba(192,132,252,0.6)]",
    icon: UserCheck,
  },
  Resolved: {
    dot: "bg-emerald-400",
    glow: "shadow-[0_0_8px_rgba(52,211,153,0.6)]",
    icon: CheckCircle2,
  },
  Closed: {
    dot: "bg-zinc-500",
    glow: "",
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: TicketStatus;
  className?: string;
}) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.Open;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase transition-all backdrop-blur-sm",
        STATUS_STYLES[status],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", config.dot, config.glow)} />
      {status}
    </span>
  );
}

export function PriorityBadge({
  priority,
  className,
}: {
  priority: TicketPriority;
  className?: string;
}) {
  const isUrgent = priority === "Urgent";
  const isHigh = priority === "High";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase transition-all backdrop-blur-sm",
        PRIORITY_STYLES[priority],
        isUrgent && "shadow-[0_0_12px_rgba(239,68,68,0.4)] border-red-500/50 bg-red-500/20 text-red-200",
        className,
      )}
    >
      {isUrgent ? (
        <Flame className="size-3 text-red-400 animate-bounce" />
      ) : isHigh ? (
        <AlertTriangle className="size-3 text-amber-400" />
      ) : (
        <Signal className={cn("size-3", priority === "Low" ? "opacity-50" : "text-sky-400")} />
      )}
      {priority}
    </span>
  );
}

export function CategoryLabel({ category, className }: { category: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-white/8 bg-white/5 px-2 py-0.5 text-[10px] font-bold tracking-[0.14em] text-zinc-300 uppercase",
        className,
      )}
    >
      <Circle className="size-1.5 fill-red-500 text-red-500 shadow-[0_0_6px_rgba(239,68,68,0.8)]" />
      {category}
    </span>
  );
}

