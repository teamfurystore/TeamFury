import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  Gamepad2,
  Globe2,
  Hash,
  Mail,
  Package,
  RotateCcw,
  ShieldAlert,
  User,
  UserCheck,
  UserRound,
} from "lucide-react";

import { CategoryLabel, PriorityBadge, StatusBadge } from "@/components/support/Badges";
import { AdminReplyForm } from "@/components/support/AdminReplyForm";
import { AdminTicketControls } from "@/components/support/AdminTicketControls";
import { TicketActivityLogTimeline } from "@/components/support/TicketActivityLogTimeline";
import { ErrorState } from "@/components/support/States";
import { TicketConversation } from "@/components/support/TicketConversation";
import { requirePageAdmin } from "@/lib/auth";
import { getAdminTicket, getStaffMembers } from "@/lib/tickets";
import type { StaffMember, TicketDetail } from "@/lib/types";
import { formatDateTime, initials } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Admin · Manage Ticket | TEAM FURY",
};

export const dynamic = "force-dynamic";

function MetaRow({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: typeof Hash;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 border-b border-white/5 last:border-0">
      <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-mono tracking-wider text-zinc-400 uppercase">
        <Icon className="size-3.5 text-zinc-500" />
        {label}
      </span>
      <span
        className={`text-right text-[11px] break-all text-zinc-200 ${mono ? "font-mono" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}

export default async function AdminTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageAdmin();
  const { id } = await params;

  let ticket: TicketDetail | null = null;
  let staffList: StaffMember[] = [];
  let loadError = false;

  try {
    const [ticketData, staff] = await Promise.all([
      getAdminTicket(id),
      getStaffMembers(),
    ]);
    ticket = ticketData;
    staffList = staff;
  } catch (error) {
    console.error("[admin] ticket detail failed:", error);
    loadError = true;
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/tickets"
          className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="size-4" />
          Back to queue
        </Link>
        <ErrorState
          title="Could not open the ticket"
          description="The ticket could not be loaded from Supabase. Try refreshing the page."
        />
      </div>
    );
  }

  if (!ticket) notFound();

  const isClosed = ticket.status === "Closed";
  const isResolved = ticket.status === "Resolved";

  const hasDynamicFields =
    ticket.order_id ||
    ticket.product_name ||
    ticket.payment_reference ||
    ticket.riot_id ||
    ticket.region ||
    ticket.vp_package ||
    ticket.trade_reference ||
    ticket.account_reference ||
    ticket.refund_reason ||
    ticket.item_name ||
    ticket.ban_reason;

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/10">
        <Link
          href="/admin/tickets"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/60 transition hover:text-white cursor-pointer"
        >
          <ArrowLeft className="size-4 text-red-500" />
          <span>Back to Tickets</span>
        </Link>

        <div className="flex items-center gap-2">
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 Cols: Main conversation, details, and activity audit log */}
        <div className="space-y-6 lg:col-span-2">
          {/* Header Card */}
          <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-red-400">
                  #{ticket.ticket_code}
                </span>
                <span className="text-white/20 text-xs">/</span>
                <CategoryLabel category={ticket.category} />
                {ticket.subcategory && (
                  <span className="text-xs text-white/60 bg-white/5 px-2 py-0.5 rounded-md border border-white/10">
                    {ticket.subcategory}
                  </span>
                )}
              </div>
              <span className="text-xs text-white/50">
                Created {formatDateTime(ticket.created_at)}
              </span>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <h1 className="text-xl sm:text-2xl font-bold text-white">
                {ticket.subject}
              </h1>

              {/* Player description */}
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-1.5">
                  Initial Customer Description
                </p>
                <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap">
                  {ticket.description}
                </p>
              </div>

              {/* Dynamic Category Case References */}
              {hasDynamicFields && (
                <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 font-mono mb-2">
                    Case Specifications & References
                  </p>
                  {ticket.order_id && (
                    <MetaRow icon={Hash} label="Order / Receipt ID" value={ticket.order_id} mono />
                  )}
                  {ticket.product_name && (
                    <MetaRow icon={Package} label="Product / Account" value={ticket.product_name} />
                  )}
                  {ticket.payment_reference && (
                    <MetaRow icon={CreditCard} label="Payment Reference / UTR" value={ticket.payment_reference} mono />
                  )}
                  {ticket.riot_id && (
                    <MetaRow icon={User} label="Riot ID" value={ticket.riot_id} mono />
                  )}
                  {ticket.region && (
                    <MetaRow icon={Globe2} label="Server / Region" value={ticket.region} />
                  )}
                  {ticket.vp_package && (
                    <MetaRow icon={Gamepad2} label="VP Package" value={ticket.vp_package} />
                  )}
                  {ticket.trade_reference && (
                    <MetaRow icon={Hash} label="Trade Reference" value={ticket.trade_reference} mono />
                  )}
                  {ticket.account_reference && (
                    <MetaRow icon={User} label="Account Reference" value={ticket.account_reference} />
                  )}
                  {ticket.refund_reason && (
                    <MetaRow icon={RotateCcw} label="Refund Reason" value={ticket.refund_reason} />
                  )}
                  {ticket.item_name && (
                    <MetaRow icon={Package} label="Item Name" value={ticket.item_name} />
                  )}
                  {ticket.ban_reason && (
                    <MetaRow icon={ShieldAlert} label="Stated Ban Reason" value={ticket.ban_reason} />
                  )}
                </div>
              )}

              {ticket.appeal_statement && (
                <div className="rounded-xl border border-red-500/20 bg-red-950/10 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-red-400 font-mono mb-1">
                    Appeal Statement
                  </p>
                  <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap">
                    {ticket.appeal_statement}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Conversation (Customer replies + Public replies + Staff Internal Notes) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-white/10">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">
                Conversation History ({ticket.messages.length})
              </h2>
              <span className="text-xs text-white/40">
                Includes staff internal notes
              </span>
            </div>
            <TicketConversation messages={ticket.messages} />
          </section>

          {/* Admin Reply Form (Public response or Internal Note) */}
          <section>
            <AdminReplyForm ticketCode={ticket.ticket_code} closed={isClosed} />
          </section>

          {/* Complete Ticket Activity / Audit Timeline */}
          <section>
            <TicketActivityLogTimeline logs={ticket.activityLogs || []} />
          </section>
        </div>

        {/* Right Col: Operations Controls & Customer Info */}
        <div className="space-y-6">
          {/* Operations Controls */}
          <AdminTicketControls
            ticketCode={ticket.ticket_code}
            status={ticket.status}
            priority={ticket.priority}
            department={ticket.department}
            assignedTo={ticket.assigned_to}
            resolutionMessage={ticket.resolution_message}
            resolvedAt={ticket.resolved_at}
            staffList={staffList}
          />

          {/* Customer Profile & Metadata */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">
              Customer Details
            </h2>

            <div className="flex items-center gap-3 pb-2 border-b border-white/5">
              <div className="grid size-10 place-items-center rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-white font-mono">
                {initials(ticket.user_name || ticket.user_email)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-white">
                  {ticket.user_name || "Customer"}
                </p>
                <p className="truncate text-[11px] font-mono text-zinc-400">
                  {ticket.user_email}
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <MetaRow icon={UserRound} label="Clerk ID" value={ticket.user_id} mono />
              <MetaRow icon={Mail} label="Contact Email" value={ticket.user_email} />
              <MetaRow icon={Building2} label="Department" value={ticket.department || "General Support"} />
              <MetaRow
                icon={UserCheck}
                label="Assigned Staff"
                value={ticket.assigned_to_name ? `${ticket.assigned_to_name}` : "Unassigned"}
              />
              <MetaRow icon={Clock3} label="Submitted" value={formatDateTime(ticket.created_at)} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}