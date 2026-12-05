import type { Metadata } from "next";
import Link from "next/link";
import {
  FolderOpen,
  Gamepad2,
  Lock,
  MessageSquare,
  ShieldCheck,
  Ticket as TicketIcon,
  Zap,
} from "lucide-react";

import { getSessionUser } from "@/lib/auth";
import { listUserTickets } from "@/lib/tickets";
import { StatusBadge } from "@/components/support/Badges";
import { formatRelative } from "@/lib/utils";
import { SITE_CONFIG } from "@/utils/config";

export const metadata: Metadata = {
  title: "Support Operations Hub | TEAM FURY",
  description: "Track accounts, submit ban appeals, unlock requests, and get priority 24/7 Valorant assistance.",
};

export const dynamic = "force-dynamic";

export default async function SupportHubPage() {
  const user = await getSessionUser();

  let tickets: Awaited<ReturnType<typeof listUserTickets>> = [];
  if (user) {
    try {
      tickets = await listUserTickets(user.id);
    } catch {
      tickets = [];
    }
  }

  const activeTickets = tickets.filter((t) =>
    ["Open", "In Progress", "Waiting for Support", "Waiting for Customer", "Awaiting User"].includes(t.status),
  );
  const resolvedTickets = tickets.filter((t) => t.status === "Resolved" || t.status === "Closed");

  const FAQS = [
    {
      q: "How fast will support respond to my ticket?",
      a: "Our verified staff reviews every ticket within 15–45 minutes during peak hours. Urgent account, lock, or payment inquiries are prioritized.",
      Icon: Zap,
    },
    {
      q: "What should I include in a Ban Appeal?",
      a: "Include the exact error code from your Riot client, your account Riot ID, and screenshots showing innocent background processes.",
      Icon: ShieldCheck,
    },
    {
      q: "Account credentials or email not working?",
      a: "Provide your original Team Fury Order ID or Support Ticket ID. We verify ownership and reset your account credentials directly.",
      Icon: Lock,
    },
    {
      q: "When will my purchased Valorant points/account arrive?",
      a: "All Valorant accounts and VP top-ups have instant automated delivery. If a queue occurs, it completes within 15 minutes.",
      Icon: Gamepad2,
    },
  ];

  return (
    <div className="space-y-14">
      {/* ── Hero Section (Matches Hero.tsx / ContactPageClient.tsx) ── */}
      <section className="relative text-center pt-6 pb-4 max-w-3xl mx-auto overflow-hidden">
        {/* Ambient glows */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-80 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />

        <p className="text-red-500 text-xs font-bold tracking-[0.35em] uppercase mb-3">
          SUPPORT HQ · 24/7 PLAYER DISPATCH
        </p>

        <h1 className="text-4xl md:text-5xl font-extrabold leading-tight mb-4 text-white">
          How Can We <span className="text-red-500">Help You</span>, {user ? user.name : "Agent"}?
        </h1>

        <p className="text-white/60 text-base max-w-xl mx-auto mb-8">
          Direct line to Team Fury support engineers. Submit ban appeals, resolve account access, track purchases, or message staff privately.
        </p>

        {/* Quick Stats Pills */}
        <div className="flex flex-wrap justify-center gap-3 mb-4">
          <span className="bg-white/5 border border-white/10 text-white/70 text-sm px-4 py-1.5 rounded-full">
            {tickets.length} Total Tickets
          </span>
          <span className="bg-white/5 border border-white/10 text-amber-300 text-sm px-4 py-1.5 rounded-full">
            {activeTickets.length} Active Review
          </span>
          <span className="bg-white/5 border border-white/10 text-emerald-400 text-sm px-4 py-1.5 rounded-full">
            {resolvedTickets.length} Resolved
          </span>
          {user?.isAdmin && (
            <Link
              href="/admin/tickets"
              className="inline-flex items-center gap-1.5 bg-red-500/15 border border-red-500/40 text-red-300 text-sm px-4 py-1.5 rounded-full hover:bg-red-500/25 transition-colors"
            >
              <ShieldCheck size={15} aria-hidden="true" />
              Admin Ticket Queue &rarr;
            </Link>
          )}
        </div>
      </section>

      {/* ── Action Cards Grid (Matches PricingCard.tsx style) ── */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Open Ticket */}
        <div className="relative rounded-2xl p-6 border flex flex-col justify-between gap-6 transition-all hover:-translate-y-1 bg-red-600/10 border-red-500 shadow-lg shadow-red-500/20">
          <span className="absolute -top-3 left-6 bg-red-600 text-white text-[10px] font-bold px-3 py-1 rounded-full tracking-widest uppercase">
            FASTEST HELP
          </span>

          <div className="space-y-3 pt-1">
            <TicketIcon size={30} strokeWidth={1.7} className="text-red-300" aria-hidden="true" />
            <div>
              <h3 className="text-lg font-bold text-white">Open New Ticket</h3>
              <p className="text-white/50 text-xs tracking-wider uppercase mt-0.5">
                SUBMIT AN INQUIRY
              </p>
            </div>
            <p className="text-sm text-white/70 leading-relaxed">
              File a structured report for Ban Appeals, Revoked Items, Locked Accounts, or Purchase verification.
            </p>
          </div>

          <Link
            href="/support/new"
            className="w-full text-center py-2.5 rounded-full font-semibold text-sm transition-all bg-red-600 hover:bg-red-500 text-white hover:scale-105 active:scale-95 shadow-md shadow-red-500/30"
          >
            Create Ticket &rarr;
          </Link>
        </div>

        {/* View My Tickets */}
        <div className="relative rounded-2xl p-6 border border-white/10 bg-white/5 flex flex-col justify-between gap-6 transition-all hover:-translate-y-1 hover:border-white/20">
          <div className="space-y-3">
            <FolderOpen size={30} strokeWidth={1.7} className="text-white/55" aria-hidden="true" />
            <div>
              <h3 className="text-lg font-bold text-white">My Support Tickets</h3>
              <p className="text-white/40 text-xs tracking-wider uppercase mt-0.5">
                TRACK STATUS & REPLIES
              </p>
            </div>
            <p className="text-sm text-white/70 leading-relaxed">
              View your existing ticket conversations, read responses from verified Team Fury engineers, and reply.
            </p>
          </div>

          <Link
            href="/support/tickets"
            className="w-full text-center py-2.5 rounded-full font-semibold text-sm transition-all border border-white/20 hover:border-white/40 text-white/80 hover:text-white hover:scale-105 active:scale-95"
          >
            View My Tickets ({tickets.length}) &rarr;
          </Link>
        </div>

        {/* Purchase & Order Inquiries */}
        <div className="relative rounded-2xl p-6 border border-white/10 bg-white/5 flex flex-col justify-between gap-6 transition-all hover:-translate-y-1 hover:border-white/20">
          <div className="space-y-3">
            <MessageSquare size={30} strokeWidth={1.7} className="text-red-400" aria-hidden="true" />
            <div>
              <h3 className="text-lg font-bold text-white">Buy Accounts & VP Orders</h3>
              <p className="text-red-400 text-xs tracking-wider uppercase mt-0.5 font-semibold">
                DIRECT ORDER DISPATCH
              </p>
            </div>
            <p className="text-sm text-white/70 leading-relaxed">
              Want to buy an account, order Valorant Points, or escalate an urgent case? Open a dedicated order ticket for fast assistance.
            </p>
          </div>

          <Link
            href="/support/new?category=Account+Purchase&subcategory=Purchase+Enquiry"
            className="w-full text-center py-2.5 rounded-full font-semibold text-sm transition-all border border-red-500/40 hover:border-red-500 bg-red-600/10 hover:bg-red-600/20 text-red-300 hover:text-white hover:scale-105 active:scale-95"
          >
            Open Order Ticket &rarr;
          </Link>
        </div>
      </section>

      {/* ── Active Tickets Section (if user has active tickets) ── */}
      {activeTickets.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
              <span className="size-2 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />
              Active Tickets ({activeTickets.length})
            </h2>
            <Link
              href="/support/tickets"
              className="text-xs text-red-400 hover:text-red-300 transition-colors font-semibold"
            >
              View All Tickets &rarr;
            </Link>
          </div>

          <div className="flex flex-col gap-3">
            {activeTickets.slice(0, 3).map((ticket) => (
              <Link
                key={ticket.id}
                href={`/support/tickets/${ticket.ticket_code}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl p-4 bg-white/5 border border-white/10 hover:border-white/20 transition-all hover:-translate-y-0.5"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-red-500">
                      #{ticket.ticket_code}
                    </span>
                    <span className="text-white/20 text-xs" aria-hidden="true">·</span>
                    <span className="text-xs text-white/50">
                      {ticket.category}
                    </span>
                  </div>
                  <p className="truncate text-sm font-semibold text-white">
                    {ticket.subject}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <StatusBadge status={ticket.status} />
                  <span className="text-xs text-white/40">
                    {formatRelative(ticket.updated_at)}
                  </span>
                  <span className="text-xs text-white/40">&rarr;</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Frequently Asked Questions (Matches ContactPageClient.tsx) ── */}
      <section className="space-y-6 pt-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white mb-2">
            Frequently Asked Questions
          </h2>
          <p className="text-white/50 text-sm">
            Quick answers to the most common Valorant account and support questions.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FAQS.map((faq) => (
            <div
              key={faq.q}
              className="rounded-2xl p-5 border border-white/10 bg-white/5 space-y-2"
            >
              <div className="flex items-center gap-2.5">
                <faq.Icon size={20} strokeWidth={1.7} className="shrink-0 text-red-400" aria-hidden="true" />
                <h3 className="text-sm font-bold text-white">{faq.q}</h3>
              </div>
              <p className="text-xs text-white/60 leading-relaxed pl-8">
                {faq.a}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
