import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Inbox,
  Lock,
  PieChart,
  RefreshCw,
  Tag,
  UserCheck,
  Users,
} from "lucide-react";

import { ErrorState, PageHeading } from "@/components/support/States";
import { requirePageAdmin } from "@/lib/auth";
import { getTicketAnalytics } from "@/lib/tickets";
import type { TicketAnalytics } from "@/lib/types";

export const metadata: Metadata = {
  title: "Ticket Analytics & Intelligence | TEAM FURY Admin",
  description: "Live real-time support analytics, response times, workload, and departmental distributions.",
};

export const dynamic = "force-dynamic";

export default async function AdminTicketAnalyticsPage() {
  await requirePageAdmin();

  let analytics: TicketAnalytics | null = null;
  let loadError = false;

  try {
    analytics = await getTicketAnalytics();
  } catch (error) {
    console.error("[admin] analytics failed:", error);
    loadError = true;
  }

  if (loadError || !analytics) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <Link
            href="/admin/tickets"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="size-4 text-red-500" />
            <span>Back to Central Queue</span>
          </Link>
        </div>
        <ErrorState
          title="Could not load analytics"
          description="Failed to load real-time database analytics. Please check Supabase connectivity."
        />
      </div>
    );
  }

  const {
    total,
    open,
    inProgress,
    waitingForCustomer,
    waitingForSupport,
    resolved,
    closed,
    unassigned,
    urgent,
    avgFirstResponseMinutes,
    avgResolutionHours,
    byCategory,
    byDepartment,
    byStatus,
    createdPerDay,
    staffWorkload = [],
  } = analytics;

  return (
    <div className="space-y-8">
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <Link
            href="/admin/tickets"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/50 hover:text-white transition-colors mb-3 cursor-pointer"
          >
            <ArrowLeft className="size-3.5 text-red-500" />
            <span>Back to Tickets</span>
          </Link>
          <p className="text-red-500 text-xs font-bold tracking-[0.35em] uppercase mb-2">
            INTELLIGENCE
          </p>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white">
            Support Analytics
          </h1>
          <p className="text-white/60 text-sm mt-1">
            Real-time operations metrics, response times, team workload, and case distributions.
          </p>
        </div>

        <Link
          href="/admin/tickets/analytics"
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2 text-xs font-semibold text-white/80 hover:bg-white/10 hover:text-white transition-all w-fit cursor-pointer"
        >
          <RefreshCw className="size-3.5" />
          <span>Refresh Data</span>
        </Link>
      </div>

      {/* ── Section 14 Core KPI Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {[
          {
            label: "Total Tickets",
            value: total,
            color: "text-white",
            bg: "bg-white/[0.03] border-white/10",
            icon: Inbox,
          },
          {
            label: "Open Tickets",
            value: open,
            color: "text-sky-400",
            bg: "bg-sky-500/5 border-sky-500/20",
            icon: Clock,
          },
          {
            label: "In Progress",
            value: inProgress,
            color: "text-amber-400",
            bg: "bg-amber-500/5 border-amber-500/20",
            icon: Clock,
          },
          {
            label: "Waiting for Customer",
            value: waitingForCustomer,
            color: "text-purple-400",
            bg: "bg-purple-500/5 border-purple-500/20",
            icon: Users,
          },
          {
            label: "Waiting for Support",
            value: waitingForSupport,
            color: "text-blue-400",
            bg: "bg-blue-500/5 border-blue-500/20",
            icon: Clock,
          },
          {
            label: "Resolved Tickets",
            value: resolved,
            color: "text-emerald-400",
            bg: "bg-emerald-500/5 border-emerald-500/20",
            icon: CheckCircle2,
          },
          {
            label: "Closed Tickets",
            value: closed,
            color: "text-zinc-400",
            bg: "bg-zinc-700/10 border-zinc-700/30",
            icon: Lock,
          },
          {
            label: "Unassigned Queue",
            value: unassigned,
            color: unassigned > 0 ? "text-amber-300 font-bold" : "text-zinc-400",
            bg: unassigned > 0 ? "bg-amber-500/10 border-amber-500/30" : "bg-white/[0.03] border-white/10",
            icon: UserCheck,
          },
          {
            label: "Urgent Priority",
            value: urgent,
            color: urgent > 0 ? "text-red-400 font-black animate-pulse" : "text-zinc-400",
            bg: urgent > 0 ? "bg-red-500/15 border-red-500/40 shadow-lg shadow-red-500/10" : "bg-white/[0.03] border-white/10",
            icon: Flame,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between transition-all ${kpi.bg}`}
            >
              <div className="flex items-center justify-between text-xs text-white/50">
                <span className="font-medium">{kpi.label}</span>
                <Icon className="size-4 opacity-50" />
              </div>
              <p className={`mt-3 text-2xl sm:text-3xl font-extrabold ${kpi.color}`}>
                {kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* ── Operational Velocity (Response & Resolution Times) ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* First Response Time */}
        <div className="rounded-2xl border border-white/10 bg-[#121218]/90 p-6 backdrop-blur-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono">
              Average First Response Time
            </span>
            <Clock className="size-4 text-sky-400" />
          </div>
          <p className="text-3xl sm:text-4xl font-black text-white font-mono">
            {avgFirstResponseMinutes !== null
              ? avgFirstResponseMinutes < 60
                ? `${avgFirstResponseMinutes}m`
                : `${Math.round((avgFirstResponseMinutes / 60) * 10) / 10}h`
              : "N/A"}
          </p>
          <p className="text-xs text-white/50">
            {avgFirstResponseMinutes !== null
              ? "Calculated from ticket submission to first staff response."
              : "No initial staff replies recorded yet."}
          </p>
        </div>

        {/* Resolution Time */}
        <div className="rounded-2xl border border-white/10 bg-[#121218]/90 p-6 backdrop-blur-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono">
              Average Resolution Time
            </span>
            <CheckCircle2 className="size-4 text-emerald-400" />
          </div>
          <p className="text-3xl sm:text-4xl font-black text-white font-mono">
            {avgResolutionHours !== null
              ? avgResolutionHours < 24
                ? `${avgResolutionHours}h`
                : `${Math.round((avgResolutionHours / 24) * 10) / 10}d`
              : "N/A"}
          </p>
          <p className="text-xs text-white/50">
            {avgResolutionHours !== null
              ? "Average elapsed time from ticket creation until marked resolved."
              : "No tickets marked resolved yet."}
          </p>
        </div>
      </div>

      {/* ── Breakdowns Grid (Category, Department, Status, 14-day stream) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tickets by Category */}
        <div className="rounded-2xl border border-white/10 bg-[#121218]/90 p-6 backdrop-blur-xl space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400 font-mono flex items-center justify-between">
            <span>TICKETS BY CATEGORY</span>
            <Tag className="size-4 text-zinc-500" />
          </h2>

          <div className="space-y-3">
            {Object.keys(byCategory).length === 0 ? (
              <p className="text-xs text-white/40">No tickets found.</p>
            ) : (
              Object.entries(byCategory).map(([cat, count]) => {
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white font-medium">{cat}</span>
                      <span className="text-white/60 font-mono">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full bg-red-600 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Tickets by Department */}
        <div className="rounded-2xl border border-white/10 bg-[#121218]/90 p-6 backdrop-blur-xl space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400 font-mono flex items-center justify-between">
            <span>TICKETS BY DEPARTMENT</span>
            <Building2 className="size-4 text-zinc-500" />
          </h2>

          <div className="space-y-3">
            {Object.keys(byDepartment).length === 0 ? (
              <p className="text-xs text-white/40">No departmental data.</p>
            ) : (
              Object.entries(byDepartment).map(([dept, count]) => {
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={dept} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white font-medium">{dept}</span>
                      <span className="text-white/60 font-mono">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Tickets Created Per Day (Recent 14 days) */}
        <div className="rounded-2xl border border-white/10 bg-[#121218]/90 p-6 backdrop-blur-xl space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400 font-mono flex items-center justify-between">
            <span>TICKETS CREATED PER DAY (RECENT 14 DAYS)</span>
            <Calendar className="size-4 text-zinc-500" />
          </h2>

          {createdPerDay.length === 0 ? (
            <p className="text-xs text-white/40">No daily ticket activity recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {createdPerDay.map(({ date, count }) => {
                const maxInPeriod = Math.max(...createdPerDay.map((d) => d.count), 1);
                const barWidth = Math.round((count / maxInPeriod) * 100);
                return (
                  <div key={date} className="flex items-center gap-3 text-xs">
                    <span className="w-24 shrink-0 font-mono text-zinc-400 text-[11px]">
                      {date}
                    </span>
                    <div className="h-3 flex-1 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-red-600 to-amber-500 rounded-full"
                        style={{ width: `${Math.max(barWidth, 6)}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono font-bold text-white">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Staff Workload Table */}
        <div className="rounded-2xl border border-white/10 bg-[#121218]/90 p-6 backdrop-blur-xl space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400 font-mono flex items-center justify-between">
            <span>STAFF WORKLOAD & ASSIGNMENTS</span>
            <UserCheck className="size-4 text-zinc-500" />
          </h2>

          {staffWorkload.length === 0 ? (
            <p className="text-xs text-white/40">
              No staff members have been assigned tickets yet. Use the Ticket Operations sidebar in any ticket to assign staff.
            </p>
          ) : (
            <div className="divide-y divide-white/5">
              <div className="grid grid-cols-[1.5fr_1fr_1fr] pb-2 text-[10px] font-bold uppercase font-mono text-zinc-500">
                <span>Staff Member</span>
                <span className="text-center">Active Load</span>
                <span className="text-right">Total Assigned</span>
              </div>
              {staffWorkload.map((staff) => (
                <div
                  key={staff.name}
                  className="grid grid-cols-[1.5fr_1fr_1fr] py-2.5 items-center text-xs"
                >
                  <span className="font-semibold text-white truncate">{staff.name}</span>
                  <span className="text-center font-mono text-amber-400 font-bold">
                    {staff.activeTickets}
                  </span>
                  <span className="text-right font-mono text-zinc-400">
                    {staff.totalAssigned}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
