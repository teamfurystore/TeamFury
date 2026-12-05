import type { ReactNode } from "react";
import { requirePageAdmin } from "@/lib/auth";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminNavTabs from "@/components/admin/AdminNavTabs";

export default async function AdminTicketsLayout({ children }: { children: ReactNode }) {
  await requirePageAdmin();

  return (
    <div className="min-h-screen bg-[#0d0d0d] text-white">
      {/* Top bar */}
      <AdminHeader />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Navigation tabs */}
        <AdminNavTabs />

        {/* Page Content */}
        <main>{children}</main>
      </div>
    </div>
  );
}
