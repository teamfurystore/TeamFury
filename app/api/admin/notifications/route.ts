import { requireApiAdmin } from "@/lib/auth";
import { handleApiError, HttpError, privateJson } from "@/lib/http";
import {
  getAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
} from "@/lib/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiAdmin();
    const data = await getAdminNotifications();
    return privateJson(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireApiAdmin();
    const payload = (await request.json().catch(() => null)) as
      | { id?: unknown; all?: unknown }
      | null;

    if (!payload) throw new HttpError(400, "Invalid request body.");

    if (payload.all === true) {
      await markAllAdminNotificationsRead();
      return privateJson({ ok: true });
    }

    if (typeof payload.id !== "string" || !payload.id) {
      throw new HttpError(400, "Notification id is required.");
    }

    await markAdminNotificationRead(payload.id);
    return privateJson({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
