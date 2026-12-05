"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import AdminNavTabs, { type AdminTabId } from "@/components/admin/AdminNavTabs";
import ContactsTab from "@/components/admin/ContactsTab";
import ReviewsTab from "@/components/admin/ReviewsTab";
import ProductsTab from "@/components/admin/ProductsTab";
import ErrorBoundary from "@/components/ui/ErrorBoundary";

const TAB_METADATA: Record<
  "products" | "reviews" | "contacts",
  { title: string; subtitle: string }
> = {
  products: {
    title: "Products Management",
    subtitle: "Manage account listings, pricing, and skin inventories.",
  },
  reviews: {
    title: "Customer Reviews",
    subtitle: "Moderate customer testimonials, ratings, and feedback visibility.",
  },
  contacts: {
    title: "Contact Messages",
    subtitle: "Review incoming customer inquiries and form submissions.",
  },
};

function DashboardContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const paramTab = searchParams.get("tab") as "products" | "reviews" | "contacts" | null;
  const [active, setActive] = useState<"products" | "reviews" | "contacts">("products");

  useEffect(() => {
    if (paramTab && ["products", "reviews", "contacts"].includes(paramTab)) {
      setActive(paramTab);
    }
  }, [paramTab]);

  function handleTabChange(tab: AdminTabId) {
    if (tab === "products" || tab === "reviews" || tab === "contacts") {
      setActive(tab);
      router.replace(`/admin/dashboard?tab=${tab}`, { scroll: false });
    }
  }

  const meta = TAB_METADATA[active];

  return (
    <div className="space-y-6">
      {/* Navigation tabs matching Support Tickets */}
      <AdminNavTabs active={active} onTabChange={handleTabChange} />

      {/* Header matching Support Tickets */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <p className="text-red-500 text-xs font-bold tracking-[0.35em] uppercase mb-2">
            ADMIN PORTAL
          </p>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white">
            {meta.title}
          </h1>
          <p className="text-white/60 text-sm mt-1">
            {meta.subtitle}
          </p>
        </div>
      </div>

      {/* Tab content */}
      <ErrorBoundary variant="inline">
        {active === "products" && <ProductsTab />}
        {active === "reviews" && <ReviewsTab />}
        {active === "contacts" && <ContactsTab />}
      </ErrorBoundary>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse bg-white/5 rounded-2xl" />}>
      <DashboardContent />
    </Suspense>
  );
}
