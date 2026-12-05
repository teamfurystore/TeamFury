"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BarChart3,
  Building2,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  User,
} from "lucide-react";

import {
  CATEGORIES,
  DEPARTMENTS,
  PRIORITIES,
  STATUSES,
} from "@/lib/constants";
import type { AdminTicketFilters, StaffMember } from "@/lib/types";
import { cn } from "@/lib/utils";

export function AdminTicketFiltersBar({
  filters,
  staffList = [],
}: {
  filters: AdminTicketFilters;
  staffList?: StaffMember[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState(filters.q ?? "");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setQuery(filters.q ?? "");
  }, [filters.q]);

  function navigate(next: AdminTicketFilters) {
    const params = new URLSearchParams();
    if (next.status) params.set("status", next.status);
    if (next.category) params.set("category", next.category);
    if (next.department) params.set("department", next.department);
    if (next.assignedTo) params.set("assignedTo", next.assignedTo);
    if (next.priority) params.set("priority", next.priority);
    if (next.q) params.set("q", next.q);
    if (next.sort) params.set("sort", next.sort);

    const queryString = params.toString();
    startTransition(() => {
      router.push(queryString ? `/admin/tickets?${queryString}` : "/admin/tickets");
    });
  }

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === (filters.q ?? "")) return;

    const timeout = window.setTimeout(() => {
      navigate({ ...filters, q: trimmed || undefined });
    }, 450);

    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const activeFilters = [
    filters.status,
    filters.category,
    filters.department,
    filters.assignedTo,
    filters.priority,
    filters.q,
  ].filter(Boolean).length;

  const selectStyle =
    "bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-red-500/60 transition-colors";

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-3">
      {/* Search & Analytics Row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-white/30" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search Ticket ID (TF-...), customer email, or subject..."
            className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-9 py-2 text-xs sm:text-sm text-white placeholder-white/30 focus:outline-none focus:border-red-500/60 transition-colors"
            aria-label="Search tickets"
          />
          {isPending ? (
            <Loader2 className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-red-400" />
          ) : null}
        </div>

        <Link
          href="/admin/tickets/analytics"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/90 hover:text-white border border-white/10 text-xs font-semibold transition-all cursor-pointer shrink-0"
        >
          <BarChart3 className="size-4 text-red-400" />
          <span>Ticket Analytics</span>
        </Link>
      </div>

      {/* Filter Selects Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {/* Status */}
        <select
          value={filters.status ?? ""}
          onChange={(e) =>
            navigate({
              ...filters,
              status: (e.target.value || undefined) as AdminTicketFilters["status"],
            })
          }
          className={selectStyle}
          aria-label="Filter by status"
        >
          <option value="" className="bg-[#121218]">All Statuses</option>
          {STATUSES.map((status) => (
            <option key={status} value={status} className="bg-[#121218]">
              {status}
            </option>
          ))}
        </select>

        {/* Category */}
        <select
          value={filters.category ?? ""}
          onChange={(e) =>
            navigate({
              ...filters,
              category: (e.target.value || undefined) as AdminTicketFilters["category"],
            })
          }
          className={selectStyle}
          aria-label="Filter by category"
        >
          <option value="" className="bg-[#121218]">All Categories</option>
          {CATEGORIES.map((category) => (
            <option key={category.value} value={category.value} className="bg-[#121218]">
              {category.value}
            </option>
          ))}
        </select>

        {/* Department */}
        <select
          value={filters.department ?? ""}
          onChange={(e) =>
            navigate({
              ...filters,
              department: (e.target.value || undefined) as AdminTicketFilters["department"],
            })
          }
          className={selectStyle}
          aria-label="Filter by department"
        >
          <option value="" className="bg-[#121218]">All Departments</option>
          {DEPARTMENTS.map((dept) => (
            <option key={dept} value={dept} className="bg-[#121218]">
              {dept}
            </option>
          ))}
        </select>

        {/* Staff Assignment */}
        <select
          value={filters.assignedTo ?? ""}
          onChange={(e) =>
            navigate({
              ...filters,
              assignedTo: e.target.value || undefined,
            })
          }
          className={selectStyle}
          aria-label="Filter by assigned staff"
        >
          <option value="" className="bg-[#121218]">All Staff</option>
          <option value="unassigned" className="bg-[#121218]">Unassigned</option>
          {staffList.map((staff) => (
            <option key={staff.id} value={staff.user_id} className="bg-[#121218]">
              {staff.name}
            </option>
          ))}
        </select>

        {/* Priority */}
        <select
          value={filters.priority ?? ""}
          onChange={(e) =>
            navigate({
              ...filters,
              priority: (e.target.value || undefined) as AdminTicketFilters["priority"],
            })
          }
          className={selectStyle}
          aria-label="Filter by priority"
        >
          <option value="" className="bg-[#121218]">All Priorities</option>
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority} className="bg-[#121218]">
              {priority}
            </option>
          ))}
        </select>

        {/* Sort */}
        <select
          value={filters.sort ?? "newest"}
          onChange={(e) =>
            navigate({
              ...filters,
              sort: e.target.value as AdminTicketFilters["sort"],
            })
          }
          className={selectStyle}
          aria-label="Sort tickets"
        >
          <option value="newest" className="bg-[#121218]">Newest First</option>
          <option value="oldest" className="bg-[#121218]">Oldest First</option>
          <option value="updated" className="bg-[#121218]">Recently Updated</option>
        </select>
      </div>

      {/* Filter Summary & Reset */}
      <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs text-white/50">
        <span className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className="size-3.5 text-white/40" />
          {activeFilters > 0
            ? `${activeFilters} active filter${activeFilters > 1 ? "s" : ""}`
            : "Showing all queue tickets"}
        </span>

        {activeFilters > 0 && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              navigate({ sort: filters.sort });
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/10 bg-white/5 text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RotateCcw className="size-3" />
            <span>Reset filters</span>
          </button>
        )}
      </div>
    </div>
  );
}