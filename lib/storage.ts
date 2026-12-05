import "server-only";

import { randomUUID } from "node:crypto";

import {
  ALLOWED_IMAGE_TYPES,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
} from "@/lib/constants";
import { HttpError } from "@/lib/http";
import type { Attachment } from "@/lib/types";
import {
  ATTACHMENTS_BUCKET,
  SIGNED_URL_TTL_SECONDS,
  getSupabaseAdmin,
} from "@/lib/supabase/admin";

function sniffImageType(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return "image/gif";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export interface PreparedImage {
  file: File;
  bytes: Uint8Array;
  type: string;
}

export function getImageFiles(formData: FormData): File[] {
  return formData
    .getAll("attachments")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);
}

/** Validates count, MIME type, size, and magic bytes before any upload. */
export async function validateImages(files: File[]): Promise<PreparedImage[]> {
  if (files.length > MAX_ATTACHMENTS) {
    throw new HttpError(400, `You can attach at most ${MAX_ATTACHMENTS} images.`);
  }

  const validated: PreparedImage[] = [];

  for (const file of files) {
    const declared = file.type.toLowerCase();
    if (!ALLOWED_IMAGE_TYPES[declared]) {
      throw new HttpError(400, "Attachments must be JPG, PNG, WEBP, or GIF images.");
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      throw new HttpError(400, `Each image must be 5 MB or smaller (${file.name}).`);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const sniffed = sniffImageType(bytes);
    if (!sniffed || sniffed !== declared) {
      throw new HttpError(400, `"${file.name}" does not look like a valid ${declared} image.`);
    }

    validated.push({ file, bytes, type: declared });
  }

  return validated;
}

export async function uploadAttachments(
  ticketId: string,
  images: PreparedImage[],
): Promise<Attachment[]> {
  if (images.length === 0) return [];

  const supabase = getSupabaseAdmin();
  const uploaded: Attachment[] = [];

  try {
    for (const image of images) {
      const extension = ALLOWED_IMAGE_TYPES[image.type];
      const path = `tickets/${ticketId}/${randomUUID()}.${extension}`;
      const displayName = image.file.name.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 120);

      const { error } = await supabase.storage.from(ATTACHMENTS_BUCKET).upload(path, image.bytes, {
        contentType: image.type,
        cacheControl: "3600",
        upsert: false,
      });

      if (error) {
        console.error("[storage] upload failed:", error.message);
        throw new HttpError(502, "Could not upload attachments. Please try again.");
      }

      uploaded.push({
        path,
        name: displayName || `image.${extension}`,
        size: image.file.size,
        type: image.type,
      });
    }

    return uploaded;
  } catch (error) {
    await removeAttachments(uploaded.map((item) => item.path));
    throw error;
  }
}

export async function removeAttachments(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage.from(ATTACHMENTS_BUCKET).remove(paths);
    if (error) console.error("[storage] cleanup failed:", error.message);
  } catch (error) {
    console.error("[storage] cleanup failed:", error);
  }
}

/**
 * Creates short-lived signed URLs for private attachments.
 * Callers must already have verified ownership/admin access.
 */
export async function signAttachments(paths: string[]): Promise<Map<string, string | null>> {
  const result = new Map<string, string | null>();
  if (paths.length === 0) return result;

  try {
    const supabase = getSupabaseAdmin();
    const unique = Array.from(new Set(paths));
    const { data, error } = await supabase.storage
      .from(ATTACHMENTS_BUCKET)
      .createSignedUrls(unique, SIGNED_URL_TTL_SECONDS);

    if (error) {
      console.error("[storage] signed URL failed:", error.message);
      unique.forEach((path) => result.set(path, null));
      return result;
    }

    for (const item of data ?? []) {
      if (item.path) {
        result.set(item.path, item.error ? null : item.signedUrl);
      }
    }
    unique.forEach((path) => {
      if (!result.has(path)) result.set(path, null);
    });
  } catch (error) {
    console.error("[storage] signed URL failed:", error);
    paths.forEach((path) => result.set(path, null));
  }

  return result;
}
