import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getAdminEmails, sendMail } from "@/lib/mail";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.YOUPI_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });
  const raw = await request.text();
  const presented = (request.headers.get("x-gateway-signature") || "").replace(/^sha256=/i, "");
  const expected = createHmac("sha256", secret).update(raw, "utf8").digest("hex");
  const a = Buffer.from(presented, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: "Invalid signature." }, { status: 401 });

  try {
    const event = JSON.parse(raw) as { event?: string; deliveryId?: string; orderId?: string; paymentId?: string; amount?: string; amountPaise?: number; currency?: string; method?: string; settlementState?: string; utr?: string };
    if (!event.deliveryId || !event.orderId) return NextResponse.json({ error: "Missing event identifiers." }, { status: 400 });
    const supabase = getSupabaseAdmin();
    const { data: order, error } = await supabase.from("account_orders").select("id,price_inr,payment_status,fulfillment_status,youpi_payment_id")
      .eq("order_number", event.orderId).maybeSingle();
    if (error) throw error;
    if (!order) return NextResponse.json({ received: true, ignored: true });
    const { data: prior } = await supabase.from("account_order_events").select("id").eq("event_key", event.deliveryId).maybeSingle();
    if (prior) return NextResponse.json({ received: true, duplicate: true });

    const reconciled = event.event === "RECONCILED" && event.method === "UPI" && event.settlementState === "RECONCILED";
    const failed = ["FAILED", "EXPIRED", "CANCELLED"].includes(event.event || "");
    if (reconciled) {
      const expectedPaise = Math.round(Number(order.price_inr) * 100);
      if (event.currency !== "INR" || Number(event.amountPaise) !== expectedPaise || (order.youpi_payment_id && event.paymentId !== order.youpi_payment_id)) {
        return NextResponse.json({ error: "Payment details do not match order." }, { status: 409 });
      }
      const update = await supabase.from("account_orders").update({ payment_status: "completed", fulfillment_status: "awaiting_credentials", paid_at: new Date().toISOString(), youpi_payment_id: event.paymentId, utr_reference: event.utr || null }).eq("id", order.id).eq("fulfillment_status", "payment_pending");
      if (update.error) throw update.error;
      const adminEmails = getAdminEmails();
      if (adminEmails.length) {
        const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamfury.store").replace(/\/$/, "");
        await sendMail(adminEmails[0], `[Team Fury] Paid account order ${event.orderId}`, `<p>Payment reconciled for account order <strong>${event.orderId}</strong>.</p><p>Open <a href="${siteUrl}/admin/orders">Admin Orders</a> to prepare delivery.</p>`);
      }
    } else if (["OBSERVED_SUCCESS", "MANUAL_REVIEW"].includes(event.event || "") && order.fulfillment_status === "payment_pending") {
      const update = await supabase.from("account_orders").update({ payment_status: "review" }).eq("id", order.id).eq("fulfillment_status", "payment_pending");
      if (update.error) throw update.error;
    } else if (failed && order.fulfillment_status === "payment_pending") {
      const update = await supabase.from("account_orders").update({ payment_status: "failed" }).eq("id", order.id);
      if (update.error) throw update.error;
    }
    const record = await supabase.from("account_order_events").insert({ order_id: order.id, event_key: event.deliveryId, event_type: event.event || "UNKNOWN", details: { paymentId: event.paymentId || null } });
    if (record.error && record.error.code !== "23505") throw record.error;
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("YouPI webhook error:", error);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
