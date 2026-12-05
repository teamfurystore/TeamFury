"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Gamepad2, Mail, Star, Ticket, BarChart3, ShoppingBag } from "lucide-react";

export type AdminTabId = "products" | "reviews" | "contacts" | "tickets" | "analytics" | "orders";

interface AdminNavTabsProps {
  active?: AdminTabId;
  onTabChange?: (tab: AdminTabId) => void;
}

const TABS = [
  { id: "products" as const, label: "Products", Icon: Gamepad2, href: "/admin/dashboard?tab=products" },
  { id: "reviews" as const, label: "Reviews", Icon: Star, href: "/admin/dashboard?tab=reviews" },
  { id: "contacts" as const, label: "Contacts", Icon: Mail, href: "/admin/dashboard?tab=contacts" },
  { id: "tickets" as const, label: "Support Tickets", Icon: Ticket, href: "/admin/tickets" },
  { id: "orders" as const, label: "Account Orders", Icon: ShoppingBag, href: "/admin/orders" },
];

export default function AdminNavTabs({ active, onTabChange }: AdminNavTabsProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  let currentActive: AdminTabId = "products";
  if (active) {
    currentActive = active;
  } else if (pathname?.startsWith("/admin/tickets/analytics")) {
    currentActive = "analytics";
  } else if (pathname?.startsWith("/admin/tickets")) {
    currentActive = "tickets";
  } else if (pathname?.startsWith("/admin/orders")) {
    currentActive = "orders";
  } else if (pathname === "/admin/dashboard") {
    const tabParam = searchParams.get("tab");
    if (tabParam === "reviews" || tabParam === "contacts" || tabParam === "products") {
      currentActive = tabParam;
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {TABS.map(({ id, label, Icon, href }) => {
          const isActive = currentActive === id;
          const isDashboardTab = id === "products" || id === "reviews" || id === "contacts";

          if (onTabChange && isDashboardTab) {
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
                  isActive
                    ? "text-white bg-white/10 border border-white/15 shadow-sm"
                    : "text-white/50 hover:text-white hover:bg-white/5 border border-transparent font-medium"
                }`}
              >
                <Icon size={16} className={isActive ? "text-red-400" : ""} />
                <span>{label}</span>
              </button>
            );
          }

          return (
            <Link
              key={id}
              href={href}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
                isActive
                  ? "text-white bg-white/10 border border-white/15 shadow-sm"
                  : "text-white/50 hover:text-white hover:bg-white/5 border border-transparent font-medium"
              }`}
            >
              <Icon size={16} className={isActive ? "text-red-400" : ""} />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>

      <div className="flex items-center gap-2.5">
        <Link
          href="/admin/tickets/analytics"
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            currentActive === "analytics"
              ? "text-white bg-white/10 border border-white/15 shadow-sm"
              : "text-white/80 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10"
          }`}
        >
          <BarChart3 size={14} className={currentActive === "analytics" ? "text-red-400" : "text-red-400/80"} />
          <span>Analytics</span>
        </Link>
      </div>
    </div>
  );
}

