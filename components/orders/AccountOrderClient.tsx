"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Clock3, Copy, ExternalLink, LoaderCircle, ShieldCheck } from "lucide-react";

type AccountOrder = {
  id: string; order_number: string; product_title: string; price_inr: number;
  payment_status: string; fulfillment_status: string; customer_email: string;
  delivered_credentials: { username: string; password: string; notes?: string } | null;
  riot_otp_code: string | null; created_at: string; paid_at: string | null;
  riot_otp_provided_at: string | null;
};

const steps = ["payment_pending", "awaiting_credentials", "credentials_delivered", "otp_requested", "otp_provided", "completed"];
const labels: Record<string, string> = { payment_pending: "Payment pending", awaiting_credentials: "Preparing account", credentials_delivered: "Secure your account", otp_requested: "OTP requested", otp_provided: "Enter your OTP", completed: "Complete" };

export default function AccountOrderClient({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<AccountOrder | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const [seconds, setSeconds] = useState(300);

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/account-orders/${orderId}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load your order.");
    setOrder(data.order);
  }, [orderId]);

  useEffect(() => {
    refresh().catch((err) => setError(err.message));
    const poll = window.setInterval(() => refresh().catch(() => undefined), 5000);
    return () => window.clearInterval(poll);
  }, [refresh]);

  useEffect(() => {
    if (!order?.riot_otp_provided_at) return;
    const providedAt = new Date(order.riot_otp_provided_at).getTime();
    const tick = () => setSeconds(Math.max(0, 300 - Math.floor((Date.now() - providedAt) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [order?.riot_otp_provided_at]);

  async function action(actionName: "request_otp" | "complete") {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/account-orders/${orderId}/actions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: actionName }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update the order.");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update the order."); }
    finally { setBusy(false); }
  }

  async function copy(value: string, kind: string) {
    await navigator.clipboard.writeText(value);
    setCopied(kind); window.setTimeout(() => setCopied(""), 1600);
  }

  if (!order) return <main className="min-h-[70vh] bg-[#09090b] text-white grid place-items-center"><div className="text-center"><LoaderCircle className="animate-spin mx-auto mb-3 text-red-400" /><p className="text-white/50">{error || "Loading order…"}</p></div></main>;
  const activeStep = steps.indexOf(order.fulfillment_status);

  return <main className="min-h-screen bg-[#09090b] text-white px-5 py-14">
    <div className="max-w-3xl mx-auto">
      <Link href="/shop" className="text-sm text-white/50 hover:text-white">← Back to shop</Link>
      <div className="mt-7 rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:p-9">
        <p className="text-xs font-bold tracking-[.25em] text-red-400 uppercase">Account order · {order.order_number}</p>
        <h1 className="mt-3 text-3xl font-black">{labels[order.fulfillment_status] || "Order update"}</h1>
        <p className="mt-2 text-white/55">{order.product_title} · ₹{Number(order.price_inr).toLocaleString("en-IN")}</p>
        <div className="mt-7 grid grid-cols-3 sm:grid-cols-6 gap-2" aria-label="Order progress">
          {steps.map((step, index) => <div key={step} className="space-y-2"><div className={`h-1.5 rounded-full ${index <= activeStep ? "bg-red-500" : "bg-white/10"}`} /><p className={`text-[10px] leading-tight ${index <= activeStep ? "text-white/75" : "text-white/30"}`}>{labels[step]}</p></div>)}
        </div>
        <div className="mt-7 rounded-2xl bg-white/[0.04] border border-white/8 p-5">
          {order.fulfillment_status === "payment_pending" && <p className="text-white/70">Complete payment in the YouPI checkout. We only begin delivery after the payment is reconciled against the bank statement.</p>}
          {order.fulfillment_status === "payment_pending" && order.payment_status === "review" && <p className="mt-3 text-sm text-amber-200">A payment alert was received. Your order is waiting for bank statement reconciliation before fulfillment begins.</p>}
          {order.fulfillment_status === "payment_pending" && order.payment_status === "failed" && <p className="mt-3 text-sm text-amber-200">This payment attempt did not complete. <Link href="/cart" className="underline">Return to your cart</Link> to try again.</p>}
          {order.fulfillment_status === "awaiting_credentials" && <div className="flex gap-3"><Clock3 className="text-amber-400 shrink-0" /><p>Payment verified. Your account will be delivered in about 10–30 minutes to <strong>{order.customer_email}</strong>.</p></div>}
          {order.delivered_credentials && order.fulfillment_status !== "completed" && <div className="space-y-4">
            <p className="flex items-center gap-2 text-emerald-300 font-semibold"><ShieldCheck size={18} /> Your account details are ready</p>
            {[{ label: "Riot username", value: order.delivered_credentials.username }, { label: "Password", value: order.delivered_credentials.password }].map((field) => <div key={field.label} className="flex items-center justify-between gap-3 rounded-xl bg-black/30 px-4 py-3"><div><p className="text-xs text-white/40">{field.label}</p><code className="break-all">{field.value}</code></div><button onClick={() => copy(field.value, field.label)} aria-label={`Copy ${field.label}`} className="p-2 text-white/50 hover:text-white"><Copy size={16} />{copied === field.label && <span className="sr-only">Copied</span>}</button></div>)}
            {order.delivered_credentials.notes && <p className="text-sm text-white/60 whitespace-pre-wrap">{order.delivered_credentials.notes}</p>}
            <a href="https://account.riotgames.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-red-300 hover:text-red-200">Open Riot account management <ExternalLink size={14} /></a>
            <p className="text-sm text-white/55">Sign in, update the account email and password, then request the verification code when Riot sends it to the original email.</p>
          </div>}
          {order.fulfillment_status === "credentials_delivered" && <button disabled={busy} onClick={() => action("request_otp")} className="mt-4 w-full rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 px-4 py-3 font-bold">{busy ? "Requesting…" : "Request Riot verification OTP"}</button>}
          {order.fulfillment_status === "otp_requested" && <p className="text-amber-200">Your OTP request is with the seller. This page will update when the code is provided.</p>}
          {order.fulfillment_status === "otp_provided" && <div className="space-y-4 text-center"><p className="text-white/60">Enter this code on Riot to finish securing the account.</p><div className="text-4xl tracking-[.35em] font-black">{seconds > 0 ? order.riot_otp_code || "••••••" : "••••••"}</div><p className="text-xs text-white/45">{seconds > 0 ? `Code expires in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "This code expired. Requesting a fresh code…"}</p>{seconds > 0 && order.riot_otp_code && <button onClick={() => copy(order.riot_otp_code!, "otp")} className="inline-flex items-center gap-2 text-sm text-red-300"><Copy size={14} />{copied === "otp" ? "Copied" : "Copy OTP"}</button>}<button disabled={busy || seconds <= 0 || !order.riot_otp_code} onClick={() => action("complete")} className="block w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-3 font-bold">{busy ? "Finishing…" : "Account successfully secured"}</button></div>}
          {order.fulfillment_status === "completed" && <p className="flex items-center gap-2 text-emerald-300 font-semibold"><Check size={18} /> Account handover complete. Thanks for shopping with Team Fury.</p>}
          {order.fulfillment_status === "disputed" && <p className="text-amber-200">This order is under review. Contact support for an update.</p>}
        </div>
        {error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
        <p className="mt-5 text-xs text-white/30">Order updates refresh automatically. Keep this page private because it contains account access details.</p>
      </div>
    </div>
  </main>;
}
