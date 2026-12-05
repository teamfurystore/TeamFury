"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, ExternalLink, LogOut } from "lucide-react";
import { supabase } from "@/utils/supabaseClient";

export default function AdminHeader() {
  const router = useRouter();

  async function handleLogout() {
    await supabase.auth.signOut();
    document.cookie = "sb-access-token=; path=/; max-age=0";
    router.push("/admin");
  }

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0d0d0d]/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
        {/* Left: Branding */}
        <div className="flex items-center gap-2.5">
          <ShieldCheck size={18} className="text-red-500" aria-hidden="true" />
          <span className="font-extrabold text-white text-sm tracking-wider uppercase">
            TEAM FURY
          </span>
          <span className="text-white/20 text-xs">·</span>
          <span className="text-xs font-semibold text-white/60">
            Admin Portal
          </span>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-white/50 hover:text-white transition-colors px-2.5 py-1.5 rounded-lg hover:bg-white/5"
          >
            <span>Storefront</span>
            <ExternalLink size={12} className="opacity-60" />
          </Link>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-white/60 hover:text-white transition-colors px-3 py-1.5 rounded-lg hover:bg-white/10 border border-white/10 cursor-pointer"
          >
            <LogOut size={12} className="opacity-60" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}

