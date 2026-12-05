"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { ShoppingCart, Menu, X, User as UserIcon } from "lucide-react";
import { SITE_CONFIG, NAV_LINKS } from "@/utils/config";
import { useCart } from "@/contexts/CartContext";
import { useTransition } from "@/contexts/TransitionContext";
import { useUser, UserButton } from "@clerk/nextjs";

export default function Navbar() {
  const pathname = usePathname();
  const { totalItems, vpTotalItems } = useCart();
  const cartCount = totalItems + vpTotalItems;
  const { navigate, isTransitioning } = useTransition();
  const { isSignedIn, isLoaded, user } = useUser();
  const [menuOpen, setMenuOpen] = useState(false);

  if (pathname?.startsWith("/admin")) return null;

  function go(href: string) {
    if (pathname === href) return;
    setMenuOpen(false);
    navigate(href);
  }

  const displayName = user?.firstName || user?.username || user?.emailAddresses[0]?.emailAddress?.split("@")[0] || "Agent";

  return (
    <header className="sticky top-0 z-50 w-full bg-[#0d0d0d]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">

        {/* Logo */}
        <button
          onClick={() => go("/")}
          className="text-red-500 font-extrabold text-xl tracking-widest uppercase hover:text-red-400 transition-colors cursor-pointer"
        >
          {SITE_CONFIG.name}
        </button>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((link) => {
            const isActive = pathname === link.href;
            return (
              <button
                key={link.href}
                onClick={() => go(link.href)}
                disabled={isTransitioning}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors disabled:pointer-events-none cursor-pointer ${
                  isActive
                    ? "text-white bg-white/10"
                    : "text-white/60 hover:text-white hover:bg-white/5"
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Right */}
        <div className="flex items-center gap-3">
          {/* Clerk Auth: Desktop */}
          {isLoaded && isSignedIn ? (
            <div className="hidden sm:flex items-center pl-1">
              <UserButton
                appearance={{
                  elements: {
                    userButtonAvatarBox:
                      "w-8 h-8 rounded-full border border-red-500/50 shadow-[0_0_12px_rgba(239,68,68,0.35)] hover:scale-105 transition-transform",
                  },
                }}
              />
            </div>
          ) : (
            <button
              onClick={() => go("/login")}
              disabled={isTransitioning}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-red-500/40 text-red-400 hover:text-white hover:bg-red-600/20 text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer"
            >
              <UserIcon size={14} />
              <span>Sign In</span>
            </button>
          )}

          {/* Cart */}
          <button
            onClick={() => go("/cart")}
            disabled={isTransitioning}
            aria-label="Cart"
            className="relative flex items-center justify-center w-10 h-10 rounded-full border border-white/10 hover:border-red-500/50 hover:bg-white/5 transition-colors disabled:pointer-events-none cursor-pointer"
          >
            <ShoppingCart size={18} className="text-white/70" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-bold min-w-4 h-4 px-1 rounded-full flex items-center justify-center animate-scale-in">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </button>

          {/* Mobile toggle */}
          <button
            className="md:hidden flex items-center justify-center w-10 h-10 rounded-full border border-white/10 hover:bg-white/5 transition-colors cursor-pointer"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={18} className="text-white/70" /> : <Menu size={18} className="text-white/70" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {menuOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#0d0d0d] px-6 py-4 flex flex-col gap-1">
          {/* User section on mobile */}
          {isLoaded && isSignedIn ? (
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-white/10">
              <div className="flex items-center gap-3">
                <UserButton />
                <div>
                  <p className="text-xs font-bold text-white">{displayName}</p>
                  <p className="text-[10px] text-white/40">Manage Profile & Orders</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 pb-3 mb-2 border-b border-white/10">
              <button
                onClick={() => go("/login")}
                className="py-2.5 px-3 rounded-xl border border-red-500/40 text-red-400 hover:bg-red-500/10 text-xs font-semibold text-center uppercase tracking-wider transition-colors cursor-pointer"
              >
                Sign In
              </button>
              <button
                onClick={() => go("/signup")}
                className="py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold text-center uppercase tracking-wider transition-colors shadow-[0_0_15px_rgba(239,68,68,0.3)] cursor-pointer"
              >
                Enlist
              </button>
            </div>
          )}

          {NAV_LINKS.map((link) => {
            const isActive = pathname === link.href;
            return (
              <button
                key={link.href}
                onClick={() => go(link.href)}
                disabled={isTransitioning}
                className={`px-4 py-3 rounded-xl text-sm font-medium text-left transition-colors disabled:pointer-events-none cursor-pointer ${
                  isActive
                    ? "text-white bg-white/10"
                    : "text-white/60 hover:text-white hover:bg-white/5"
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
