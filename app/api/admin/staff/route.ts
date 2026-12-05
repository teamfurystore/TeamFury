import { requireApiAdmin } from "@/lib/auth";
import { handleApiError, privateJson } from "@/lib/http";
import { getStaffMembers } from "@/lib/tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiAdmin();
    const staff = await getStaffMembers();
    return privateJson({ staff });
  } catch (error) {
    return handleApiError(error);
  }
}

