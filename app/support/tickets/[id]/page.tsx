import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Gamepad2,
  Globe2,
  Hash,
  MessageSquare,
  Package,
  RotateCcw,
  ShieldAlert,
  User,
  UserCheck,
} from "lucide-react";

import { CategoryLabel, PriorityBadge, StatusBadge } from "@/components/support/Badges";
import { CustomerTicketActions } from "@/components/support/CustomerTicketActions";
import { ReplyForm } from "@/components/support/ReplyForm";
import { ErrorState } from "@/components/support/States";
import { TicketConversation } from "@/components/support/TicketConversation";
import { requirePageUser } from "@/lib/auth";
import { getUserTicket } from "@/lib/tickets";
import type { TicketDetail } from "@/lib/types";
import { formatDateTime, formatRelative } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Ticket Details | TEAM FURY",
  description: "View ticket thread and transmit replies.",
};

export const dynamic = "force-dynamic";

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Hash;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 border-b border-white/5 last:border-0">
      <span className="flex items-center gap-2 text-xs text-white/50">
        <Icon className="size-3.5 text-white/40 shrink-0" />
        {label}
      </span>
      <span className="text-right text-xs font-semibold text-white break-words">{value}</span>
    </div>
  );
}

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;

  let ticket: TicketDetail | null = null;
  let loadError = false;

  try {
    ticket = await getUserTicket(user.id, id);
  } catch (error) {
    console.error("[support] ticket detail failed:", error);
    loadError = true;
  }

  if (loadError) {
    return (
      <div className="space-y-5">
        <Link
          href="/support/tickets"
          className="inline-flex items-center gap-2 text-xs font-semibold text-white/60 hover:text-white transition-colors"
        >
          <ArrowLeft className="size-4 text-red-500" />
          <span>Back to Tickets</span>
        </Link>
        <ErrorState
          title="Could not open ticket"
          description="The ticket could not be loaded from the database. Please verify your connection."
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
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Top Breadcrumb & Status */}
      <div className="flex items-center justify-between pb-4 border-b border-white/10">
        <Link
          href="/support/tickets"
          className="inline-flex items-center gap-2 text-xs font-semibold text-white/60 hover:text-white transition-colors"
        >
          <ArrowLeft className="size-4 text-red-500" />
          <span>Back to My Tickets</span>
        </Link>

        <div className="flex items-center gap-2">
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
        </div>
      </div>

      {/* Main Ticket Info Card */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-red-500 font-mono tracking-wider">
              #{ticket.ticket_code}
            </span>
            <span className="text-white/20 text-xs">·</span>
            <CategoryLabel category={ticket.category} />
            {ticket.subcategory && (
              <span className="text-xs text-white/60 bg-white/5 border border-white/10 px-2 py-0.5 rounded-md">
                {ticket.subcategory}
              </span>
            )}
            {ticket.department && (
              <span className="inline-flex items-center gap-1 text-xs text-zinc-400 bg-white/[0.03] border border-white/5 px-2 py-0.5 rounded-md">
                <Building2 className="size-3 text-zinc-500" />
                {ticket.department}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4 text-xs text-white/40">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-3.5 text-white/30" />
              {formatDateTime(ticket.created_at)}
            </span>
            <span>·</span>
            <span>Updated {formatRelative(ticket.updated_at)}</span>
          </div>
        </div>

        <h1 className="text-xl sm:text-2xl font-extrabold text-white">
          {ticket.subject}
        </h1>

        {/* Dynamic Category Details */}
        {hasDynamicFields && (
          <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 space-y-1">
            <p className="text-[11px] font-bold text-white/40 uppercase tracking-wider mb-2">
              Provided Case References
            </p>
            {ticket.order_id && (
              <DetailRow icon={Hash} label="Order / Receipt ID" value={ticket.order_id} />
            )}
            {ticket.product_name && (
              <DetailRow icon={Package} label="Product / Account Name" value={ticket.product_name} />
            )}
            {ticket.payment_reference && (
              <DetailRow icon={CreditCard} label="Payment Reference / UTR" value={ticket.payment_reference} />
            )}
            {ticket.riot_id && (
              <DetailRow icon={User} label="Riot ID" value={ticket.riot_id} />
            )}
            {ticket.region && (
              <DetailRow icon={Globe2} label="Server / Region" value={ticket.region} />
            )}
            {ticket.vp_package && (
              <DetailRow icon={Gamepad2} label="VP Package" value={ticket.vp_package} />
            )}
            {ticket.trade_reference && (
              <DetailRow icon={Hash} label="Trade Reference" value={ticket.trade_reference} />
            )}
            {ticket.account_reference && (
              <DetailRow icon={User} label="Account Reference" value={ticket.account_reference} />
            )}
            {ticket.refund_reason && (
              <DetailRow icon={RotateCcw} label="Refund Reason" value={ticket.refund_reason} />
            )}
            {ticket.item_name && (
              <DetailRow icon={Package} label="Item Name" value={ticket.item_name} />
            )}
            {ticket.ban_reason && (
              <DetailRow icon={ShieldAlert} label="Stated Ban Reason" value={ticket.ban_reason} />
            )}
          </div>
        )}

        {ticket.appeal_statement && (
          <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
            <p className="text-xs font-bold text-white/60 mb-1">Appeal Statement</p>
            <p className="text-xs text-white/80 leading-relaxed whitespace-pre-wrap">
              {ticket.appeal_statement}
            </p>
          </div>
        )}

      {/* Customer Ticket Actions (Close / Reopen) */}
      <CustomerTicketActions ticketCode={ticket.ticket_code} status={ticket.status} />
    </div>

    {/* Claimed / In Progress Banner */}
    {(ticket.status === "In Progress" || ticket.assigned_to) && !isResolved && !isClosed && (
      <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-5 flex items-start gap-3.5">
        <div className="grid size-9 place-items-center rounded-xl bg-blue-600 text-white shrink-0 shadow-lg shadow-blue-500/20">
          <UserCheck className="size-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-400">
              TICKET CLAIMED · UNDER ACTIVE INVESTIGATION
            </p>
            {ticket.assigned_to_name && (
              <>
                <span className="text-white/20 text-xs">·</span>
                <span className="text-xs font-semibold text-white/80">
                  Specialist: {ticket.assigned_to_name}
                </span>
              </>
            )}
          </div>
          <p className="mt-1 text-sm text-white/90 leading-relaxed">
            A Team Fury support specialist has claimed your ticket and is actively reviewing your request. You will receive updates directly on this thread and via email.
          </p>
        </div>
      </div>
    )}

    {/* Resolution Banner */}
      {isResolved && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-600/10 p-5 flex items-start gap-3.5">
          <div className="grid size-9 place-items-center rounded-xl bg-emerald-600 text-white shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              TICKET RESOLVED BY TEAM FURY STAFF
            </p>
            <p className="mt-1 text-sm text-white/90 leading-relaxed">
              {ticket.resolution_message ||
                "This inquiry has been reviewed and marked as resolved. If you still need help, click Reopen Ticket above or send a reply below."}
            </p>
            {ticket.resolved_at && (
              <p className="mt-2 text-xs text-white/40">
                Resolved on {formatDateTime(ticket.resolved_at)}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Conversation Thread */}
      <section className="space-y-4 pt-2">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <MessageSquare className="size-4 text-red-500" />
          <span>Messages & Conversation ({ticket.messages.length})</span>
        </h2>

        <TicketConversation messages={ticket.messages} />
      </section>

      {/* Reply Box */}
      <section className="pt-2">
        <ReplyForm
          ticketCode={ticket.ticket_code}
          closed={isClosed}
          resolved={isResolved}
        />
      </section>
    </div>
  );
}