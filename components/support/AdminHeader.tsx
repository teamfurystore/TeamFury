import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { ExternalLink, ShieldCheck, Ticket } from "lucide-react";

import type { SessionUser } from "@/lib/auth";
import { AdminNotifications } from "@/components/support/AdminNotifications";
import { Logo } from "@/components/support/Logo";

export function AdminHeader({ user }: { user: SessionUser }) {
  return (
    <header className="sticky top-0 z-40 border-b border-red-500/25 bg-[#080608]/90 backdrop-blur-xl">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-500/70 to-transparent" />
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 sm:px-6">
        <Logo href="/admin/tickets" subtitle="Support Ops" />

        <span className="hidden rounded border border-red-500/30 bg-red-500/10 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.16em] text-red-300 uppercase sm:inline">
          Admin
        </span>

        <nav className="ml-auto flex items-center gap-1" aria-label="Admin navigation">
          <Link
            href="/admin/tickets"
            className="inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-zinc-400 transition hover:bg-zinc-900 hover:text-white sm:px-3 sm:text-sm"
          >
            <Ticket className="size-4" />
            <span className="hidden sm:inline">All tickets</span>
          </Link>
          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-zinc-400 transition hover:bg-zinc-900 hover:text-white sm:px-3 sm:text-sm"
            title="Go to Products & Reviews Admin"
          >
            <ShieldCheck className="size-4 text-red-400" />
            <span className="hidden md:inline">Shop Admin</span>
          </Link>
          <Link
            href="/support/tickets"
            className="inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-zinc-400 transition hover:bg-zinc-900 hover:text-white sm:px-3 sm:text-sm"
            title="View the player-facing support site"
          >
            <ExternalLink className="size-4" />
            <span className="hidden md:inline">Player site</span>
          </Link>
        </nav>

        <div className="ml-1 flex items-center gap-2 border-l border-zinc-800 pl-2 sm:ml-2 sm:pl-3">
          <span className="hidden items-center gap-1 text-[10px] font-semibold text-emerald-400 lg:flex">
            <ShieldCheck className="size-3.5" />
            {user.email.split("@")[0]}
          </span>
          <AdminNotifications />
          <UserButton
            appearance={{
              elements: {
                avatarBox: "size-8",
                userButtonPopoverCard: "bg-zinc-950 border border-zinc-800",
              },
            }}
          />
        </div>
      </div>
    </header>
  );
}
