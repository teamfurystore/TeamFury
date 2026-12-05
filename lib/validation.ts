import "server-only";

import { z } from "zod";

import {
  CATEGORY_VALUES,
  DEPARTMENTS,
  PRIORITIES,
  STATUSES,
  isTicketCategory,
  isTicketPriority,
  isTicketStatus,
  type SupportDepartment,
} from "@/lib/constants";
import type { AdminTicketFilters } from "@/lib/types";

/**
 * Removes control characters, normalizes line endings, trims, and caps length.
 * Rendering happens through React (auto-escaped); this keeps stored text clean.
 */
export function sanitizeText(value: unknown, maxLength = 5000): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeSingleLine(value: unknown, maxLength = 200): string {
  return sanitizeText(value, maxLength).replace(/[\r\n\t]+/g, " ").trim();
}

/** Prevents user input from injecting PostgREST filter syntax in .or(...) */
export function sanitizeSearchTerm(value: unknown, maxLength = 80): string {
  return sanitizeSingleLine(value, maxLength).replace(/[^\p{L}\p{N}\s@._+\-]/gu, "");
}

const requiredText = (max: number, label: string, min = 1) =>
  z
    .string({ message: `${label} is required.` })
    .transform((value) => sanitizeText(value, max))
    .pipe(
      z
        .string()
        .min(min, `${label} must be at least ${min} characters.`)
        .max(max, `${label} must be ${max} characters or fewer.`),
    );

const optionalText = (max: number) =>
  z
    .string()
    .optional()
    .nullable()
    .transform((value) => sanitizeText(value ?? "", max));

export const ticketCreateSchema = z
  .object({
    category: z.enum(CATEGORY_VALUES, { message: "Choose a valid category." }),
    subcategory: requiredText(100, "Subcategory"),
    subject: requiredText(140, "Subject", 3),
    description: requiredText(5000, "Description", 10),

    // Dynamic fields
    orderId: optionalText(120),
    productName: optionalText(180),
    paymentReference: optionalText(120),
    riotId: optionalText(100),
    region: optionalText(80),
    vpPackage: optionalText(100),
    tradeReference: optionalText(120),
    accountReference: optionalText(120),
    refundReason: optionalText(500),

    // Legacy fields
    itemName: optionalText(180),
    banReason: optionalText(300),
    appealStatement: optionalText(5000),
  })
  .superRefine((data, ctx) => {
    // 1. Account Purchase requirements
    if (data.category === "Account Purchase") {
      if (!data.orderId && !data.paymentReference) {
        ctx.addIssue({
          code: "custom",
          path: ["orderId"],
          message: "Please provide either an Order ID or Payment Reference.",
        });
      }
    }

    // 2. VP Top-Up requirements
    if (data.category === "VP Top-Up") {
      if (!data.riotId) {
        ctx.addIssue({
          code: "custom",
          path: ["riotId"],
          message: "Riot ID (e.g. Name#TAG) is required for VP Top-Up issues.",
        });
      }
      if (!data.region) {
        ctx.addIssue({
          code: "custom",
          path: ["region"],
          message: "Server / Region is required for VP Top-Up issues.",
        });
      }
    }

    // 3. Refund / Cancellation requirements
    if (data.category === "Refund / Cancellation") {
      if (!data.refundReason) {
        ctx.addIssue({
          code: "custom",
          path: ["refundReason"],
          message: "Reason for Refund is required.",
        });
      }
    }
  });

export type TicketCreateInput = z.infer<typeof ticketCreateSchema>;

export const messageCreateSchema = z.object({
  body: requiredText(5000, "Message"),
  isInternal: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((value) => value === true || value === "true"),
});

export const adminTicketUpdateSchema = z
  .object({
    status: z.enum(STATUSES, { message: "Invalid status." }).optional(),
    priority: z.enum(PRIORITIES, { message: "Invalid priority." }).optional(),
    department: z.enum(DEPARTMENTS, { message: "Invalid department." }).optional(),
    assignedTo: optionalText(120),
    assignedToName: optionalText(140),
    assignedToEmail: optionalText(140),
    resolutionMessage: optionalText(3000),
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.priority !== undefined ||
      data.department !== undefined ||
      data.assignedTo !== undefined ||
      data.resolutionMessage !== undefined,
    { message: "No changes supplied." },
  );

export type AdminTicketUpdate = z.infer<typeof adminTicketUpdateSchema>;

export function parseAdminFilters(searchParams: URLSearchParams): AdminTicketFilters {
  const status = searchParams.get("status");
  const category = searchParams.get("category");
  const subcategory = searchParams.get("subcategory");
  const priority = searchParams.get("priority");
  const department = searchParams.get("department");
  const assignedTo = searchParams.get("assignedTo");
  const sort = searchParams.get("sort");

  return {
    status: isTicketStatus(status) ? status : undefined,
    category: isTicketCategory(category) ? category : undefined,
    subcategory: subcategory ? sanitizeSingleLine(subcategory, 100) : undefined,
    priority: isTicketPriority(priority) ? priority : undefined,
    department: department && DEPARTMENTS.includes(department as SupportDepartment)
      ? department
      : undefined,
    assignedTo: assignedTo ? sanitizeSingleLine(assignedTo, 120) : undefined,
    q: sanitizeSearchTerm(searchParams.get("q") ?? ""),
    sort: sort === "oldest" ? "oldest" : sort === "updated" ? "updated" : "newest",
  };
}
