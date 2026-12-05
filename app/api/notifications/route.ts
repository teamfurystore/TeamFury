import { requireApiUser } from "@/lib/auth";
import { handleApiError, HttpError, privateJson } from "@/lib/http";
import {
  getUserNotifications,
  markAllUserNotificationsRead,
  markUserNotificationRead,
} from "@/lib/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiUser();
    const data = await getUserNotifications(user.id);
    return privateJson(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const payload = (await request.json().catch(() => null)) as
      | { id?: unknown; all?: unknown }
      | null;

    if (!payload) throw new HttpError(400, "Invalid request body.");

    if (payload.all === true) {
      await markAllUserNotificationsRead(user.id);
      return privateJson({ ok: true });
    }

    if (typeof payload.id !== "string" || !payload.id) {
      throw new HttpError(400, "Notification id is required.");
    }

    await markUserNotificationRead(user.id, payload.id);
    return privateJson({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
