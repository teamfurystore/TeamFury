import { requireApiAdmin } from "@/lib/auth";
import { handleApiError, HttpError, privateJson } from "@/lib/http";
import { claimTicket, deleteTicketByAdmin, updateAdminTicket } from "@/lib/tickets";
import { adminTicketUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireApiAdmin();
    const { id } = await params;

    const payload = await request.json().catch(() => null);
    if (!payload) throw new HttpError(400, "Invalid request body.");

    // Handle claim shortcut
    if (payload.claim === true) {
      const ticket = await claimTicket(admin, id);
      return privateJson({
        ticket: {
          id: ticket.id,
          code: ticket.ticket_code,
          status: ticket.status,
          priority: ticket.priority,
          assignedTo: ticket.assigned_to,
          assignedToName: ticket.assigned_to_name,
        },
      });
    }

    const update = adminTicketUpdateSchema.parse(payload);
    const ticket = await updateAdminTicket(admin, id, update);

    return privateJson({
      ticket: {
        id: ticket.id,
        code: ticket.ticket_code,
        status: ticket.status,
        priority: ticket.priority,
        resolutionMessage: ticket.resolution_message,
        resolvedAt: ticket.resolved_at,
        assignedTo: ticket.assigned_to,
        assignedToName: ticket.assigned_to_name,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireApiAdmin();
    const { id } = await params;

    await deleteTicketByAdmin(admin, id);
    return privateJson({ success: true, message: `Ticket ${id} permanently deleted.` });
  } catch (error) {
    return handleApiError(error);
  }
}
