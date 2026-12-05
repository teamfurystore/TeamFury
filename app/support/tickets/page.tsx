import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ShieldAlert } from "lucide-react";

import { CustomerTicketList } from "@/components/support/CustomerTicketList";
import { ErrorState } from "@/components/support/States";
import { requirePageUser } from "@/lib/auth";
import { listUserTickets } from "@/lib/tickets";
import type { TicketListItem } from "@/lib/types";

export const metadata: Metadata = {
  title: "My Tickets | TEAM FURY",
  description: "View and manage your support tickets and staff conversations.",
};

export const dynamic = "force-dynamic";

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const user = await requirePageUser();
  const { denied } = await searchParams;

  let tickets: TicketListItem[] = [];
  let loadError = false;

  try {
    tickets = await listUserTickets(user.id);
  } catch (error) {
    console.error("[support] ticket list failed:", error);
    loadError = true;
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <p className="text-red-500 text-xs font-bold tracking-[0.35em] uppercase mb-2">
            PLAYER PORTAL
          </p>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white">
            My Support Tickets
          </h1>
          <p className="text-white/60 text-sm mt-1">
            Track status, reply to Team Fury specialists, and view case resolutions.
          </p>
        </div>

        <Link
          href="/support/new"
          className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white font-semibold px-6 py-2.5 rounded-full transition-all hover:scale-105 active:scale-95 shadow-md shadow-red-500/30 text-sm w-fit cursor-pointer"
        >
          <Plus className="size-4" />
          <span>Open New Ticket</span>
        </Link>
      </div>

      {denied === "admin" && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-400" />
            <p>
              Admin access requires authorization. Your primary email ({user.email}) is not on the admin list.
            </p>
          </div>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-semibold border border-amber-500/30 transition-colors shrink-0 w-fit cursor-pointer"
          >
            <span>Log in with Admin ID/Pass &rarr;</span>
          </Link>
        </div>
      )}

      {loadError ? (
        <ErrorState
          title="Could not connect to database"
          description="The support database did not respond. Check your database setup and try again."
        />
      ) : (
        <CustomerTicketList initialTickets={tickets} />
      )}
    </div>
  );
}