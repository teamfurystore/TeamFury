"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Calendar,
  ChevronRight,
  Clock,
  Plus,
  Search,
  Tag,
  Ticket as TicketIcon,
} from "lucide-react";

import { PriorityBadge, StatusBadge } from "@/components/support/Badges";
import { EmptyState } from "@/components/support/States";
import type { TicketListItem } from "@/lib/types";
import { formatDateTime, formatRelative } from "@/lib/utils";

interface CustomerTicketListProps {
  initialTickets: TicketListItem[];
}

export function CustomerTicketList({ initialTickets }: CustomerTicketListProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Metrics
  const metrics = useMemo(() => {
    const total = initialTickets.length;
    const open = initialTickets.filter(
      (t) => t.status === "Open" || t.status === "In Progress",
    ).length;
    const waitingSupport = initialTickets.filter(
      (t) => t.status === "Waiting for Support",
    ).length;
    const resolved = initialTickets.filter(
      (t) => t.status === "Resolved" || t.status === "Closed",
    ).length;

    return { total, open, waitingSupport, resolved };
  }, [initialTickets]);

  // Filtered tickets
  const filteredTickets = useMemo(() => {
    return initialTickets.filter((ticket) => {
      // Status filter
      if (statusFilter !== "ALL") {
        if (statusFilter === "OPEN" && !(ticket.status === "Open" || ticket.status === "In Progress")) {
          return false;
        }
        if (statusFilter === "WAITING_SUPPORT" && ticket.status !== "Waiting for Support") {
          return false;
        }
        if (
          statusFilter === "WAITING_CUSTOMER" &&
          ticket.status !== "Waiting for Customer" &&
          ticket.status !== "Awaiting User"
        ) {
          return false;
        }
        if (statusFilter === "RESOLVED" && ticket.status !== "Resolved" && ticket.status !== "Closed") {
          return false;
        }
      }

      // Search term (Ticket ID or Subject)
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const matchesCode = ticket.ticket_code.toLowerCase().includes(query);
        const matchesSubject = ticket.subject.toLowerCase().includes(query);
        const matchesCategory = ticket.category.toLowerCase().includes(query);
        const matchesSubcategory = ticket.subcategory?.toLowerCase().includes(query);
        return matchesCode || matchesSubject || matchesCategory || matchesSubcategory;
      }

      return true;
    });
  }, [initialTickets, searchTerm, statusFilter]);

  return (
    <div className="space-y-6">
      {/* ── KPI Metric Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total Tickets",
            value: metrics.total,
            color: "text-white",
            bg: "bg-white/[0.03]",
          },
          {
            label: "Open Tickets",
            value: metrics.open,
            color: "text-sky-400",
            bg: "bg-sky-500/5 border-sky-500/20",
          },
          {
            label: "Waiting for Support",
            value: metrics.waitingSupport,
            color: "text-blue-400",
            bg: "bg-blue-500/5 border-blue-500/20",
          },
          {
            label: "Resolved Tickets",
            value: metrics.resolved,
            color: "text-emerald-400",
            bg: "bg-emerald-500/5 border-emerald-500/20",
          },
        ].map((card) => (
          <div
            key={card.label}
            className={`border border-white/10 rounded-2xl p-4 sm:p-5 transition-all ${card.bg}`}
          >
            <p className="text-xs text-white/50 font-medium">{card.label}</p>
            <p className={`mt-2 text-2xl sm:text-3xl font-extrabold ${card.color}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* ── Search & Filter Controls ── */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white/[0.02] border border-white/10 rounded-2xl p-3 sm:p-4">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-white/30" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Ticket ID (TF-...) or Subject..."
            className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm text-white placeholder-white/30 focus:outline-none focus:border-red-500/60 transition-colors"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none text-xs">
          {[
            { id: "ALL", label: "All" },
            { id: "OPEN", label: "Open" },
            { id: "WAITING_SUPPORT", label: "Waiting Support" },
            { id: "WAITING_CUSTOMER", label: "Waiting You" },
            { id: "RESOLVED", label: "Resolved" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl font-medium transition-all cursor-pointer shrink-0 ${
                statusFilter === tab.id
                  ? "bg-red-600 text-white shadow-sm shadow-red-500/20"
                  : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Ticket List ── */}
      {filteredTickets.length === 0 ? (
        initialTickets.length === 0 ? (
          <EmptyState
            icon={<TicketIcon className="size-6 text-white/40" />}
            title="No support tickets yet"
            description="When you submit a ticket regarding accounts, VP top-ups, or orders, it will appear here."
            action={
              <Link
                href="/support/new"
                className="bg-red-600 hover:bg-red-500 text-white font-semibold px-6 py-2.5 rounded-full transition-all hover:scale-105 active:scale-95 shadow-md shadow-red-500/30 text-sm"
              >
                Open Your First Ticket &rarr;
              </Link>
            }
          />
        ) : (
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center">
            <p className="text-white/60 text-sm">
              No tickets found matching <span className="text-white font-medium">"{searchTerm}"</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("ALL");
              }}
              className="mt-3 text-xs text-red-400 hover:text-red-300 underline cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-3">
          {filteredTickets.map((ticket) => (
            <Link
              key={ticket.id}
              href={`/support/tickets/${ticket.ticket_code}`}
              className="group flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl p-5 bg-white/5 border border-white/10 hover:border-red-500/30 hover:bg-white/[0.07] transition-all hover:-translate-y-0.5"
            >
              <div className="space-y-2 min-w-0 flex-1">
                {/* Meta Badges */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold text-red-500 font-mono tracking-wider">
                    #{ticket.ticket_code}
                  </span>
                  <span className="text-white/20 text-xs">·</span>
                  <span className="text-xs font-semibold text-white/80 bg-white/5 border border-white/10 px-2 py-0.5 rounded-md">
                    {ticket.category}
                  </span>
                  {ticket.subcategory && (
                    <span className="text-[11px] text-white/50 bg-white/[0.03] px-2 py-0.5 rounded-md">
                      {ticket.subcategory}
                    </span>
                  )}
                  {ticket.department && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-zinc-400 bg-white/[0.03] px-2 py-0.5 rounded-md">
                      <Building2 className="size-3 text-zinc-500" />
                      {ticket.department}
                    </span>
                  )}
                </div>

                {/* Subject */}
                <h3 className="text-base font-bold text-white group-hover:text-red-400 transition-colors truncate">
                  {ticket.subject}
                </h3>

                {/* Dates */}
                <div className="flex items-center gap-3 text-[11px] text-white/40">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="size-3 text-white/30" />
                    Created {formatDateTime(ticket.created_at)}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3 text-white/30" />
                    Updated {formatRelative(ticket.updated_at)}
                  </span>
                </div>
              </div>

              {/* Status and Action */}
              <div className="flex items-center gap-3 shrink-0 self-start md:self-center">
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
                <ChevronRight className="size-4 text-white/30 group-hover:text-red-400 group-hover:translate-x-1 transition-all ml-1" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
