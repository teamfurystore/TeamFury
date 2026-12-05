import { requireApiUser } from "@/lib/auth";
import { handleApiError, privateJson } from "@/lib/http";
import { deleteTicketByCustomer } from "@/lib/tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;

    await deleteTicketByCustomer(user, id);
    return privateJson({
      success: true,
      message: `Ticket ${id} permanently deleted.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

