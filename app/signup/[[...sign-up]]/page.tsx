import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { ShieldCheck, Zap, Headphones, CheckCircle2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Create Account | TEAM FURY",
  description:
    "Join TEAM FURY — the premier marketplace for premium Valorant accounts and VP top-ups in India.",
  alternates: {
    canonical: "https://www.teamfury.store/signup",
  },
};

export default function SignupPage() {
  return (
    <div className="relative min-h-[calc(100vh-80px)] flex flex-col items-center justify-center py-12 px-4 sm:px-6">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[500px] bg-red-600/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-80 h-80 bg-rose-600/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Subtle grid pattern */}
      <div
        className="absolute inset-0 opacity-[0.025] pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(#ffffff 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="relative z-10 w-full max-w-[440px] flex flex-col items-center">
        {/* Brand Logo */}
        <Link
          href="/"
          className="text-red-500 font-black text-2xl sm:text-3xl tracking-widest uppercase hover:text-red-400 transition-colors mb-6 drop-shadow-[0_0_15px_rgba(239,68,68,0.4)]"
        >
          TEAM FURY
        </Link>

        {/* White Clerk Sign Up Card */}
        <div className="w-full flex justify-center">
          <SignUp
            path="/signup"
            signInUrl="/login"
            fallbackRedirectUrl="/"
          />
        </div>

        {/* Trust Badges */}
        <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center w-full">
          <div className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/[0.02] border border-white/5 text-[11px] text-white/50">
            <Zap size={12} className="text-amber-400 shrink-0" />
            <span>Instant</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/[0.02] border border-white/5 text-[11px] text-white/50">
            <CheckCircle2 size={12} className="text-emerald-400 shrink-0" />
            <span>Verified</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/[0.02] border border-white/5 text-[11px] text-white/50">
            <ShieldCheck size={12} className="text-blue-400 shrink-0" />
            <span>Secure</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/[0.02] border border-white/5 text-[11px] text-white/50">
            <Headphones size={12} className="text-red-400 shrink-0" />
            <span>24/7 Care</span>
          </div>
        </div>
      </div>
    </div>
  );
}
