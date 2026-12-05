import { requirePageUser } from "@/lib/auth";
import AccountOrderClient from "@/components/orders/AccountOrderClient";

export const dynamic = "force-dynamic";

export default async function AccountOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  await requirePageUser();
  const { orderId } = await params;
  return <AccountOrderClient orderId={orderId} />;
}
