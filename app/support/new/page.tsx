import type { Metadata } from "next";
import { NewTicketWizard } from "@/components/support/NewTicketWizard";
import { requirePageUser } from "@/lib/auth";
import { CATEGORY_DEFINITIONS, type TicketCategory } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Submit Support Ticket | TEAM FURY",
  description: "Open a priority support ticket with Team Fury staff.",
};

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

function strParam(val: string | string[] | undefined): string {
  return typeof val === "string" ? val : Array.isArray(val) && val[0] ? val[0] : "";
}

export default async function NewTicketPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePageUser();
  const resolved = await searchParams;
  const rawCat = strParam(resolved.category);
  const validCategory = CATEGORY_DEFINITIONS.some((c) => c.value === rawCat)
    ? (rawCat as TicketCategory)
    : undefined;

  return (
    <div className="mx-auto max-w-4xl py-2">
      <NewTicketWizard
        initialCategory={validCategory}
        initialSubcategory={strParam(resolved.subcategory) || undefined}
        initialSubject={strParam(resolved.subject) || undefined}
        initialDescription={strParam(resolved.description) || undefined}
        initialProductName={strParam(resolved.productName) || undefined}
        initialProductSlug={strParam(resolved.productSlug) || undefined}
        initialVpPackage={strParam(resolved.vpPackage) || undefined}
        initialRiotId={strParam(resolved.riotId) || undefined}
        initialRegion={strParam(resolved.region) || undefined}
      />
    </div>
  );
}

