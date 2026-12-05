"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

type Order = { id: string; order_number: string; customer_email: string; product_title: string; price_inr: number; payment_status: string; fulfillment_status: string; created_at: string };
const titles: Record<string, string> = { payment_pending: "Payment pending", awaiting_credentials: "Awaiting credentials", credentials_delivered: "Credentials delivered", otp_requested: "OTP requested", otp_provided: "OTP provided", completed: "Completed", disputed: "Disputed", cancelled: "Cancelled" };

export default function AccountOrdersClient() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<Order | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [notes, setNotes] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/admin/account-orders", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load orders.");
    setOrders(data.orders);
  }, []);

  useEffect(() => {
    refresh().catch((err) => setError(err.message));
    const timer = window.setInterval(() => refresh().catch(() => undefined), 10000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function submit(action: "dispatch" | "provide_otp") {
    if (!selected) return;
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/account-orders/${selected.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, username, password, notes, otp }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update order.");
      setSelected(null); setUsername(""); setPassword(""); setNotes(""); setOtp("");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update order."); }
    finally { setLoading(false); }
  }

  const actionable = orders.filter((order) => ["awaiting_credentials", "otp_requested"].includes(order.fulfillment_status));
  return <div className="space-y-6">
    <div className="flex items-center justify-between"><div><p className="text-xs font-bold tracking-[.3em] text-red-500">FULFILLMENT</p><h1 className="mt-2 text-3xl font-extrabold">Valorant account orders</h1><p className="mt-1 text-sm text-white/50">Paid orders and account handover requests.</p></div><button onClick={() => refresh().catch((err) => setError(err.message))} className="rounded-xl border border-white/10 p-3 text-white/60 hover:text-white" aria-label="Refresh orders"><RefreshCw size={17} /></button></div>
    {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
    <div className="grid gap-3">
      {orders.length === 0 && <div className="rounded-2xl border border-white/10 p-8 text-center text-white/50">No account orders yet.</div>}
      {orders.map((order) => <div key={order.id} className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[.03] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div><div className="flex flex-wrap items-center gap-2"><strong>{order.order_number}</strong><span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/70">{order.fulfillment_status === "payment_pending" && order.payment_status === "review" ? "Payment review" : order.fulfillment_status === "payment_pending" && order.payment_status === "failed" ? "Payment failed" : titles[order.fulfillment_status] || order.fulfillment_status}</span></div><p className="mt-1 text-sm text-white/65">{order.product_title}</p><p className="mt-1 text-xs text-white/40">{order.customer_email} · ₹{Number(order.price_inr).toLocaleString("en-IN")} · {new Date(order.created_at).toLocaleString()}</p></div>
        {actionable.some((item) => item.id === order.id) && <button onClick={() => { setSelected(order); setError(""); }} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold hover:bg-red-500">{order.fulfillment_status === "awaiting_credentials" ? "Dispatch account" : "Provide OTP"}</button>}
      </div>)}
    </div>
    {selected && <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-labelledby="order-action-title"><div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#151518] p-6"><div className="flex justify-between gap-4"><div><p className="text-xs text-red-300">{selected.order_number}</p><h2 id="order-action-title" className="mt-1 text-xl font-bold">{selected.fulfillment_status === "awaiting_credentials" ? "Dispatch account details" : "Provide Riot OTP"}</h2></div><button onClick={() => setSelected(null)} className="text-white/50">Close</button></div>
      {selected.fulfillment_status === "awaiting_credentials" ? <div className="mt-5 space-y-3"><label className="block text-xs text-white/60">Riot username<input autoComplete="off" value={username} onChange={(event) => setUsername(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3 text-sm" /></label><label className="block text-xs text-white/60">Account password<input autoComplete="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3 text-sm" /></label><label className="block text-xs text-white/60">Recovery notes (optional)<textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} rows={3} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3 text-sm" /></label></div> : <label className="mt-5 block text-xs text-white/60">6-digit Riot OTP<input inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3 text-lg tracking-[.4em]" /></label>}
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}<button disabled={loading} onClick={() => submit(selected.fulfillment_status === "awaiting_credentials" ? "dispatch" : "provide_otp")} className="mt-5 w-full rounded-xl bg-red-600 px-4 py-3 font-bold disabled:opacity-50">{loading ? "Saving…" : selected.fulfillment_status === "awaiting_credentials" ? "Dispatch account details" : "Send OTP to buyer"}</button>
      <p className="mt-3 text-xs text-white/35">Secrets are encrypted before storage. The buyer sees them only in their signed-in order page.</p></div></div>}
  </div>;
}
