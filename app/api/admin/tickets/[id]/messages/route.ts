import { requireApiAdmin } from "@/lib/auth";
import { handleApiError, HttpError, privateJson } from "@/lib/http";
import { getImageFiles, validateImages } from "@/lib/storage";
import { addAdminReply } from "@/lib/tickets";
import { messageCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireApiAdmin();
    const { id } = await params;

    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      throw new HttpError(415, "Expected multipart form data.");
    }

    const form = await request.formData();
    const { body, isInternal } = messageCreateSchema.parse({
      body: form.get("body"),
      isInternal: form.get("isInternal"),
    });

    const images = await validateImages(getImageFiles(form));
    await addAdminReply(admin, id, body, isInternal, images);

    return privateJson({ ok: true }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
