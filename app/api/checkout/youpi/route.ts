import { randomUUID } from "node:crypto";
import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { createOrderNumber, encryptOrderSecret } from "@/lib/account-orders";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: "Sign in before purchasing an account." }, { status: 401 });
    const user = await currentUser();
    const primaryEmail = user?.emailAddresses.find((item) => item.id === user.primaryEmailAddressId);
    const email = primaryEmail?.emailAddress;
    if (!email || primaryEmail?.verification?.status !== "verified") return NextResponse.json({ error: "Verify your primary email address before checkout." }, { status: 400 });

    const body = await request.json();
    const productIds = Array.isArray(body.productIds) ? [...new Set(body.productIds.filter((id: unknown) => typeof id === "string"))] as string[] : [];
    if (!productIds.length || productIds.length > 10) return NextResponse.json({ error: "Select between 1 and 10 account listings." }, { status: 400 });

    const apiUrl = process.env.YOUPI_API_URL?.trim().replace(/\/$/, "");
    const merchantId = process.env.YOUPI_MERCHANT_ID?.trim();
    const merchantKey = process.env.YOUPI_MERCHANT_KEY?.trim();
    const appUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") || new URL(request.url).origin;
    if (!apiUrl || !merchantId || !merchantKey) return NextResponse.json({ error: "UPI checkout is not configured yet." }, { status: 503 });
    encryptOrderSecret("configuration-check");

    const supabase = getSupabaseAdmin();
    const { data: products, error: productError } = await supabase.from("products")
      .select("id,title,slug,discounted_price,is_active").in("id", productIds).eq("is_active", true);
    if (productError) throw new Error(`Could not verify cart: ${productError.message}`);
    if (!products || products.length !== productIds.length) return NextResponse.json({ error: "One or more account listings are no longer available. Refresh your cart." }, { status: 409 });

    const amount = products.reduce((sum, product) => sum + Number(product.discounted_price), 0);
    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "This cart has an invalid total." }, { status: 400 });
    const id = randomUUID();
    const orderNumber = createOrderNumber();
    const productTitle = products.map((product) => product.title).join(" + ");
    const insert = await supabase.from("account_orders").insert({
      id, order_number: orderNumber, clerk_user_id: userId, customer_email: email,
      customer_name: [user?.firstName, user?.lastName].filter(Boolean).join(" ") || null,
      product_id: products.map((product) => product.id).join(","), product_title: productTitle,
      product_slug: products.length === 1 ? products[0].slug : null,
      price_inr: amount, payment_status: "pending", fulfillment_status: "payment_pending",
    });
    if (insert.error) throw new Error(`Could not create order: ${insert.error.message}`);

    const gateway = await fetch(`${apiUrl}/api/v1/payments`, {
      method: "POST", cache: "no-store",
      headers: { "content-type": "application/json", "x-merchant-id": merchantId, "x-merchant-key": merchantKey, "idempotency-key": id },
      body: JSON.stringify({
        orderId: orderNumber, amount: amount.toFixed(2), currency: "INR", method: "UPI",
        returnUrl: `${appUrl}/orders/${id}`,
        customer: { email, name: [user?.firstName, user?.lastName].filter(Boolean).join(" ") },
        metadata: { teamFuryOrderId: id, productIds },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result = await gateway.json().catch(() => ({}));
    if (!gateway.ok || typeof result.checkoutUrl !== "string") {
      await supabase.from("account_orders").delete().eq("id", id).eq("clerk_user_id", userId);
      return NextResponse.json({ error: result.error || "Payment gateway could not start checkout." }, { status: 502 });
    }
    const update = await supabase.from("account_orders").update({ youpi_payment_id: result.paymentId }).eq("id", id);
    if (update.error) throw new Error(`Checkout started but order could not be linked: ${update.error.message}`);
    return NextResponse.json({ checkoutUrl: result.checkoutUrl, orderId: id });
  } catch (error) {
    console.error("POST /api/checkout/youpi error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Checkout failed." }, { status: 500 });
  }
}
