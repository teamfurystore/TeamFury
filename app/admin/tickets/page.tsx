import type { Metadata } from "next";
import Link from "next/link";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Inbox,
  RefreshCw,
  SearchX,
  UserCheck,
} from "lucide-react";

import { PriorityBadge, StatusBadge } from "@/components/support/Badges";
import { AdminTicketFiltersBar } from "@/components/support/AdminTicketFilters";
import { EmptyState, ErrorState, PageHeading } from "@/components/support/States";
import { requirePageAdmin } from "@/lib/auth";
import { getStaffMembers, listAdminTickets, type AdminTicketListResult } from "@/lib/tickets";
import type { AdminTicketFilters, StaffMember } from "@/lib/types";
import { parseAdminFilters } from "@/lib/validation";
import { formatRelative } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Support Operations Command | TEAM FURY Admin",
};

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

function toUrlSearchParams(searchParams: SearchParams): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === "string") params.set(key, value);
    else if (Array.isArray(value) && value[0]) params.set(key, value[0]);
  }
  return params;
}

function buildHref(filters: AdminTicketFilters, page: number) {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.category) params.set("category", filters.category);
  if (filters.subcategory) params.set("subcategory", filters.subcategory);
  if (filters.department) params.set("department", filters.department);
  if (filters.assignedTo) params.set("assignedTo", filters.assignedTo);
  if (filters.priority) params.set("priority", filters.priority);
  if (filters.q) params.set("q", filters.q);
  if (filters.sort && filters.sort !== "newest") params.set("sort", filters.sort);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/admin/tickets?${qs}` : "/admin/tickets";
}

export default async function AdminTicketsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePageAdmin();

  const resolvedSearchParams = await searchParams;
  const params = toUrlSearchParams(resolvedSearchParams);
  const filters = parseAdminFilters(params);
  const requestedPage = Number(params.get("page") ?? "1");

  let result: AdminTicketListResult | null = null;
  let staffList: StaffMember[] = [];
  let loadError = false;

  try {
    const [ticketsResult, staff] = await Promise.all([
      listAdminTickets(filters, requestedPage),
      getStaffMembers(),
    ]);
    result = ticketsResult;
    staffList = staff;
  } catch (error) {
    console.error("[admin] ticket table failed:", error);
    loadError = true;
  }

  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  const hasFilters = Boolean(
    filters.status ||
      filters.category ||
      filters.department ||
      filters.assignedTo ||
      filters.priority ||
      filters.q,
  );

  return (
    <div className="space-y-6">
      {/* Header matching Team Fury Portal styling */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <p className="text-red-500 text-xs font-bold tracking-[0.35em] uppercase mb-2">
            ADMIN PORTAL
          </p>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white">
            Support Tickets
          </h1>
          <p className="text-white/60 text-sm mt-1">
            Review customer inquiries, assign specialist teams, and manage case resolutions.
          </p>
        </div>

        <Link
          href="/admin/tickets"
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2 text-xs font-semibold text-white/80 hover:bg-white/10 hover:text-white transition-all w-fit cursor-pointer"
        >
          <RefreshCw className="size-3.5" />
          <span>Refresh Queue</span>
        </Link>
      </div>

      <AdminTicketFiltersBar filters={filters} staffList={staffList} />

      {loadError ? (
        <ErrorState
          title="Could not load the ticket queue"
          description="The support database did not respond. Verify your Supabase schema and database connection."
        />
      ) : !result || result.items.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={<SearchX className="size-6 text-white/40" />}
            title="No tickets match criteria"
            description="Adjust your search term, department, status, or category selector."
            action={
              <Link
                href="/admin/tickets"
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-5 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Reset filters
              </Link>
            }
          />
        ) : (
          <EmptyState
            icon={<Inbox className="size-6 text-white/40" />}
            title="Ticket queue clear"
            description="There are currently zero open tickets logged in the database."
          />
        )
      ) : (
        <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden backdrop-blur-sm">
          {/* Header */}
          <div className="hidden grid-cols-[8.5rem_1.4fr_1fr_1fr_7.5rem_7.5rem_7.5rem] gap-4 border-b border-white/10 bg-white/[0.03] px-5 py-3.5 text-xs font-semibold text-white/50 lg:grid">
            <span>Ticket Code</span>
            <span>Subject & Category</span>
            <span>Department & Staff</span>
            <span>Customer</span>
            <span>Status</span>
            <span>Priority</span>
            <span className="text-right">Last Action</span>
          </div>

          <div className="divide-y divide-white/5">
            {result.items.map((ticket) => (
              <Link
                key={ticket.id}
                href={`/admin/tickets/${ticket.ticket_code}`}
                className="group flex flex-col gap-3 p-4 transition-all hover:bg-white/[0.04] lg:grid lg:grid-cols-[8.5rem_1.4fr_1fr_1fr_7.5rem_7.5rem_7.5rem] lg:items-center lg:gap-4 lg:px-5 lg:py-4"
              >
                {/* Code */}
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-red-400 group-hover:text-red-300">
                    #{ticket.ticket_code}
                  </span>
                </div>

                {/* Subject & Subcategory */}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white group-hover:text-red-400 transition-colors">
                    {ticket.subject}
                  </p>
                  <p className="mt-0.5 text-xs text-white/40 flex items-center gap-1.5">
                    <span>{ticket.category}</span>
                    {ticket.subcategory && (
                      <>
                        <span className="text-white/20">/</span>
                        <span className="text-white/50">{ticket.subcategory}</span>
                      </>
                    )}
                  </p>
                </div>

                {/* Department & Staff */}
                <div className="min-w-0 text-xs">
                  <p className="flex items-center gap-1.5 text-white/80 font-medium truncate">
                    <Building2 className="size-3 text-white/40 shrink-0" />
                    <span>{ticket.department || "General Support"}</span>
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/40 truncate">
                    <UserCheck className="size-3 text-white/30 shrink-0" />
                    <span>{ticket.assigned_to_name || "Unassigned"}</span>
                  </p>
                </div>

                {/* Customer */}
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-white/80">
                    {ticket.user_name || "Customer"}
                  </p>
                  <p className="truncate text-xs text-white/40">
                    {ticket.user_email}
                  </p>
                </div>

                {/* Status */}
                <div>
                  <StatusBadge status={ticket.status} />
                </div>

                {/* Priority */}
                <div>
                  <PriorityBadge priority={ticket.priority} />
                </div>

                {/* Last Action */}
                <div className="flex items-center justify-between text-right text-xs text-white/40 lg:justify-end">
                  <span>{formatRelative(ticket.last_message_at || ticket.updated_at)}</span>
                  <ChevronRight className="size-4 text-white/30 transition group-hover:translate-x-1 group-hover:text-red-400 lg:ml-2" />
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.02] px-5 py-3 text-xs">
              <span className="text-white/40 text-xs">
                Showing page {requestedPage} of {totalPages} ({result.total} total)
              </span>

              <div className="flex items-center gap-2">
                {requestedPage > 1 && (
                  <Link
                    href={buildHref(filters, requestedPage - 1)}
                    className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <ChevronLeft className="size-3.5" />
                    Previous
                  </Link>
                )}
                {requestedPage < totalPages && (
                  <Link
                    href={buildHref(filters, requestedPage + 1)}
                    className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    Next
                    <ChevronRight className="size-3.5" />
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}