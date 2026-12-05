"use client";

import { Toaster } from "sonner";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import AdminHeader from "@/components/admin/AdminHeader";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  useAdminAuth(); // redirect to /admin on any 401 from API routes

  return (
    <div className="min-h-screen bg-[#0d0d0d] text-white">
      {/* Toast notifications */}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#161616",
            border: "1px solid rgba(255,255,255,0.1)",
            color: "#fff",
            fontSize: "13px",
            borderRadius: "12px",
          },
        }}
      />

      {/* Top bar */}
      <AdminHeader />

      {/* Page */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {children}
      </div>
    </div>
  );
}
