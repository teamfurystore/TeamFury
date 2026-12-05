"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HelpCircle, Plus, ShieldCheck, Ticket, LayoutDashboard } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { NotificationBell } from "@/components/support/NotificationBell";
import { cn } from "@/lib/utils";

export function SiteHeader({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();

  const links = [
    { href: "/support", label: "Overview", icon: HelpCircle, exact: true },
    { href: "/support/tickets", label: "My Tickets", icon: Ticket },
    { href: "/support/new", label: "New Ticket", icon: Plus, highlight: true },
  ];

  return (
    <div className="w-full border-b border-white/8 bg-[#0b0b10]/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-2.5">
        {/* Left: Section Identity */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="flex size-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,1)]" />
            <span className="font-mono text-xs font-black uppercase tracking-widest text-white">
              SUPPORT HQ
            </span>
          </div>

          <span className="text-zinc-700 hidden sm:inline">|</span>

          {/* Quick Nav Tabs */}
          <nav className="flex items-center gap-1 sm:gap-1.5" aria-label="Support navigation">
            {links.map((link) => {
              const isActive = link.exact
                ? pathname === link.href
                : pathname.startsWith(link.href);
              const Icon = link.icon;

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    link.highlight
                      ? "bg-red-600/90 text-white shadow-[0_0_12px_rgba(239,68,68,0.4)] hover:bg-red-500"
                      : isActive
                        ? "bg-white/10 text-white"
                        : "text-zinc-400 hover:bg-white/5 hover:text-white",
                  )}
                >
                  <Icon className="size-3.5" />
                  <span>{link.label}</span>
                </Link>
              );
            })}

            {user?.isAdmin ? (
              <Link
                href="/admin/tickets"
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-300 transition-all hover:bg-red-500/20 hover:text-white ml-1 cursor-pointer"
              >
                <ShieldCheck className="size-3.5 text-red-400" />
                <span className="hidden sm:inline">Admin Ops</span>
              </Link>
            ) : null}
          </nav>
        </div>

        {/* Right: Notifications or Sign In */}
        <div className="flex items-center gap-3">
          {user ? (
            <NotificationBell />
          ) : (
            <Link
              href="/login"
              className="rounded-full border border-red-500/40 bg-red-500/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-red-400 hover:bg-red-600 hover:text-white transition-all cursor-pointer"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
