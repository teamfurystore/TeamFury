import "server-only";

import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json(
    { error: message, ...extra },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function privateJson(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/** Converts thrown errors into safe JSON responses; never leaks internals. */
export function handleApiError(error: unknown) {
  if (error instanceof HttpError) {
    return jsonError(error.message, error.status);
  }

  if (error instanceof ZodError) {
    const first = error.issues[0];
    return jsonError(first?.message ?? "Invalid input.", 422, {
      issues: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  console.error("[support-api] unexpected error:", error);
  return jsonError("Something went wrong. Please try again.", 500);
}

/**
 * Best-effort side effects (notifications, audit rows) must never break the
 * primary ticket action. Log and continue.
 */
export async function safeSideEffect(label: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (error) {
    console.error(`[support-api] side effect failed (${label}):`, error);
  }
}
