import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { ACCOUNT_ORDER_SELECT, publicAccountOrder } from "@/lib/account-orders";
import { requireApiAdmin } from "@/lib/auth";
import { sendMail } from "@/lib/mail";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: "Sign in to view this order." }, { status: 401 });
    const { id } = await params;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("account_orders").select(ACCOUNT_ORDER_SELECT).eq("id", id).eq("clerk_user_id", userId).maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    let current = data as Record<string, unknown>;
    if (current.fulfillment_status === "otp_provided" && current.riot_otp_provided_at && Date.now() - new Date(String(current.riot_otp_provided_at)).getTime() >= 5 * 60 * 1000) {
      const { data: reset, error: resetError } = await supabase.from("account_orders").update({ fulfillment_status: "otp_requested", riot_otp_code: null }).eq("id", id).eq("clerk_user_id", userId).select(ACCOUNT_ORDER_SELECT).single();
      if (resetError) throw resetError;
      current = reset as Record<string, unknown>;
    }
    return NextResponse.json({ order: publicAccountOrder(current, current.fulfillment_status !== "completed") });
  } catch (error) {
    console.error("GET /api/account-orders/[id] error:", error);
    return NextResponse.json({ error: "Could not load this order." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireApiAdmin();
    const { id } = await params;
    const body = await request.json();
    const supabase = getSupabaseAdmin();
    const { data: order, error: loadError } = await supabase.from("account_orders").select("id,order_number,customer_email,fulfillment_status").eq("id", id).maybeSingle();
    if (loadError) throw loadError;
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

    let update: Record<string, unknown>;
    let eventType: string;
    if (body.action === "dispatch") {
      if (order.fulfillment_status !== "awaiting_credentials") return NextResponse.json({ error: "This order is not awaiting credentials." }, { status: 409 });
      const username = typeof body.username === "string" ? body.username.trim() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : "";
      if (!username || !password || username.length > 200 || password.length > 500) return NextResponse.json({ error: "Enter a valid Riot username and password." }, { status: 400 });
      const { encryptOrderSecret } = await import("@/lib/account-orders");
      update = { delivered_credentials: encryptOrderSecret(JSON.stringify({ username, password, notes })), credentials_delivered_at: new Date().toISOString(), fulfillment_status: "credentials_delivered" };
      eventType = "credentials_delivered";
    } else if (body.action === "provide_otp") {
      if (order.fulfillment_status !== "otp_requested") return NextResponse.json({ error: "The buyer has not requested an OTP." }, { status: 409 });
      const otp = typeof body.otp === "string" ? body.otp.trim() : "";
      if (!/^\d{6}$/.test(otp)) return NextResponse.json({ error: "Enter a 6-digit OTP." }, { status: 400 });
      const { encryptOrderSecret } = await import("@/lib/account-orders");
      update = { riot_otp_code: encryptOrderSecret(otp), riot_otp_provided_at: new Date().toISOString(), fulfillment_status: "otp_provided" };
      eventType = "otp_provided";
    } else {
      return NextResponse.json({ error: "Unsupported order action." }, { status: 400 });
    }
    const { data: changed, error } = await supabase.from("account_orders").update(update).eq("id", id).eq("fulfillment_status", order.fulfillment_status).select("id").maybeSingle();
    if (error) throw error;
    if (!changed) return NextResponse.json({ error: "This order changed while you were working. Refresh and try again." }, { status: 409 });
    await supabase.from("account_order_events").insert({ order_id: id, event_key: `${eventType}:${id}:${Date.now()}`, event_type: eventType, actor_id: "admin" });
    if (eventType === "credentials_delivered") {
      const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamfury.store").replace(/\/$/, "");
      await sendMail(order.customer_email, "[Team Fury] Your account order is ready", `<p>Your account details for order <strong>${order.order_number}</strong> are ready.</p><p>Sign in to Team Fury and open your <a href="${siteUrl}/orders/${id}">secure order page</a> to view them.</p><p>For your security, credentials are not included in this email.</p>`);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error ? Number(error.status) : 500;
    if (status !== 500) return NextResponse.json({ error: error instanceof Error ? error.message : "Request failed." }, { status });
    console.error("PATCH /api/account-orders/[id] error:", error);
    return NextResponse.json({ error: "Could not update this order." }, { status: 500 });
  }
}
