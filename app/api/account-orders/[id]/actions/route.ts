import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
    const { id } = await params;
    const { action } = await request.json();
    const supabase = getSupabaseAdmin();
    const { data: order, error } = await supabase.from("account_orders").select("id,fulfillment_status").eq("id", id).eq("clerk_user_id", userId).maybeSingle();
    if (error) throw error;
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    let update: Record<string, unknown>;
    let eventType: string;
    if (action === "request_otp" && order.fulfillment_status === "credentials_delivered") {
      update = { fulfillment_status: "otp_requested", riot_otp_requested_at: new Date().toISOString(), riot_otp_code: null };
      eventType = "otp_requested";
    } else if (action === "complete" && order.fulfillment_status === "otp_provided") {
      const { data: freshOrder, error: freshError } = await supabase.from("account_orders").select("riot_otp_provided_at").eq("id", id).eq("clerk_user_id", userId).single();
      if (freshError) throw freshError;
      if (!freshOrder.riot_otp_provided_at || Date.now() - new Date(freshOrder.riot_otp_provided_at).getTime() >= 5 * 60 * 1000) {
        await supabase.from("account_orders").update({ fulfillment_status: "otp_requested", riot_otp_code: null }).eq("id", id).eq("clerk_user_id", userId);
        return NextResponse.json({ error: "That OTP has expired. A fresh code has been requested." }, { status: 409 });
      }
      update = { fulfillment_status: "completed", completed_at: new Date().toISOString(), riot_otp_code: null, delivered_credentials: null };
      eventType = "completed";
    } else {
      return NextResponse.json({ error: "This action is not available for the current order status." }, { status: 409 });
    }
    const { data: changed, error: updateError } = await supabase.from("account_orders").update(update).eq("id", id).eq("clerk_user_id", userId).eq("fulfillment_status", order.fulfillment_status).select("id").maybeSingle();
    if (updateError) throw updateError;
    if (!changed) return NextResponse.json({ error: "This order changed. Refresh and try again." }, { status: 409 });
    await supabase.from("account_order_events").insert({ order_id: id, event_key: `${eventType}:${id}:${Date.now()}`, event_type: eventType, actor_id: userId });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/account-orders/[id]/actions error:", error);
    return NextResponse.json({ error: "Could not update this order." }, { status: 500 });
  }
}
