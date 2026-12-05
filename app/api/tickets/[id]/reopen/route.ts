import { requireApiUser } from "@/lib/auth";
import { handleApiError, privateJson } from "@/lib/http";
import { customerReopenTicket } from "@/lib/tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;

    const ticket = await customerReopenTicket(user, id);
    return privateJson({ ok: true, ticket });
  } catch (error) {
    return handleApiError(error);
  }
}

