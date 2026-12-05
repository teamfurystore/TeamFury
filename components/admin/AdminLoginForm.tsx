"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, TriangleAlert } from "lucide-react";
import { supabase } from "@/utils/supabaseClient";

export default function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (password.length < 6) {
      setError("Password must contain at least 6 characters.");
      setLoading(false);
      return;
    }

    let authResult = await supabase.auth.signInWithPassword({ email, password });

    if ((authResult.error || !authResult.data.session) && password.startsWith("pass-")) {
      authResult = await supabase.auth.signInWithPassword({
        email,
        password: password.replace(/^pass-/, ""),
      });
    } else if ((authResult.error || !authResult.data.session) && !password.startsWith("pass-")) {
      authResult = await supabase.auth.signInWithPassword({
        email,
        password: `pass-${password}`,
      });
    }

    const { data, error } = authResult;

    if (error || !data.session) {
      setError(error?.message ?? "Login failed. Check your credentials.");
      setLoading(false);
      return;
    }

    document.cookie = `sb-access-token=${data.session.access_token}; path=/; max-age=3600; SameSite=Lax`;
    router.push("/admin/dashboard");
  }

  return (
    <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center px-4">
      <div className="w-full max-w-sm -mt-40">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/5 border border-white/10 mb-4">
            <ShieldCheck size={22} className="text-red-400" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-white">Admin Portal</h1>
          <p className="text-sm text-white/40 mt-1">TEAM FURY — Internal Dashboard</p>
        </div>

        {/* Form */}
        <div className="bg-white/4 border border-white/10 rounded-2xl p-6">
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-white/60">Email address</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@teamfury.store"
                className={inp}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-white/60">Password</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={inp}
              />
            </div>
            {error && (
              <div className="flex items-start gap-2 text-xs text-red-400 bg-red-500/8 border border-red-500/20 rounded-lg px-3 py-2.5">
                <TriangleAlert size={14} className="mt-px shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="mt-1 bg-white text-[#0f0f0f] hover:bg-white/90 disabled:opacity-50 disabled:cursor-not-allowed font-semibold py-2.5 rounded-xl transition-colors text-sm"
            >
              {loading ? "Signing in…" : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

const inp = "bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:ring-1 focus:ring-white/30 focus:border-white/30 transition-all w-full";
