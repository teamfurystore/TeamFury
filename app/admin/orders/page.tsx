import { requirePageAdmin } from "@/lib/auth";
import AccountOrdersClient from "@/components/admin/AccountOrdersClient";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminNavTabs from "@/components/admin/AdminNavTabs";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  await requirePageAdmin();
  return <div className="min-h-screen bg-[#0d0d0d] text-white"><AdminHeader /><div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"><AdminNavTabs /><AccountOrdersClient /></div></div>;
}
