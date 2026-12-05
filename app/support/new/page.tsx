import type { Metadata } from "next";
import { NewTicketWizard } from "@/components/support/NewTicketWizard";
import { requirePageUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Submit Support Ticket | TEAM FURY",
  description: "Open a priority support ticket with Team Fury staff.",
};

export const dynamic = "force-dynamic";

export default async function NewTicketPage() {
  await requirePageUser();

  return (
    <div className="mx-auto max-w-4xl py-2">
      <NewTicketWizard />
    </div>
  );
}

