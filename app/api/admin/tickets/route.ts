import { requireApiAdmin } from "@/lib/auth";
import { handleApiError, privateJson } from "@/lib/http";
import { listAdminTickets } from "@/lib/tickets";
import { parseAdminFilters } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireApiAdmin();

    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get("page") ?? "1");
    const filters = parseAdminFilters(searchParams);
    const result = await listAdminTickets(filters, page);

    return privateJson(result);
  } catch (error) {
    return handleApiError(error);
  }
}
