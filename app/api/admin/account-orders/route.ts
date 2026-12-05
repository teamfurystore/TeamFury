import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiAdmin();
    const { data, error } = await getSupabaseAdmin().from("account_orders").select("id,order_number,customer_email,product_title,price_inr,payment_status,fulfillment_status,created_at,paid_at").order("created_at", { ascending: false }).limit(200);
    if (error) throw error;
    return NextResponse.json({ orders: data ?? [] });
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error ? Number(error.status) : 500;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load orders." }, { status });
  }
}
