import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AdminLoginForm from "@/components/admin/AdminLoginForm";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const user = await getSessionUser();
  if (user?.isAdmin) {
    redirect("/admin/tickets");
  }

  return <AdminLoginForm />;
}
