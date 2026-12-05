import { requireApiUser } from "@/lib/auth";
import { handleApiError, HttpError, privateJson } from "@/lib/http";
import { getImageFiles, validateImages } from "@/lib/storage";
import { createTicket, listUserTickets } from "@/lib/tickets";
import { ticketCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiUser();
    const tickets = await listUserTickets(user.id);
    return privateJson({ tickets });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();

    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      throw new HttpError(415, "Expected multipart form data.");
    }

    const form = await request.formData();
    const input = ticketCreateSchema.parse({
      category: form.get("category"),
      subcategory: form.get("subcategory"),
      subject: form.get("subject"),
      description: form.get("description"),
      orderId: form.get("orderId"),
      productName: form.get("productName"),
      paymentReference: form.get("paymentReference"),
      riotId: form.get("riotId"),
      region: form.get("region"),
      vpPackage: form.get("vpPackage"),
      tradeReference: form.get("tradeReference"),
      accountReference: form.get("accountReference"),
      refundReason: form.get("refundReason"),
      itemName: form.get("itemName"),
      banReason: form.get("banReason"),
      appealStatement: form.get("appealStatement"),
    });

    const images = await validateImages(getImageFiles(form));
    const ticket = await createTicket(user, input, images);

    return privateJson(
      {
        ticket: {
          id: ticket.id,
          code: ticket.ticket_code,
          status: ticket.status,
          priority: ticket.priority,
        },
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
