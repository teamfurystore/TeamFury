// Shared, client-safe constants for the Team Fury support system.

export const DEPARTMENTS = [
  "Sales Team",
  "Top-Up Team",
  "Support Team",
  "Management",
  "General Support",
] as const;

export type SupportDepartment = (typeof DEPARTMENTS)[number];

export const CATEGORY_DEFINITIONS = [
  {
    value: "Account Purchase",
    description: "Questions, verification, delivery, or issues regarding Valorant account purchases.",
    icon: "buy",
    department: "Sales Team",
    subcategories: [
      "Purchase Enquiry",
      "Payment Confirmation",
      "Order Status",
      "Account Delivery Issue",
      "Wrong Account Received",
    ],
  },
  {
    value: "VP Top-Up",
    description: "Issues and status regarding Valorant Points top-up packages.",
    icon: "payment",
    department: "Top-Up Team",
    subcategories: [
      "VP Not Received",
      "Top-Up Pending",
      "Payment Issue",
      "Region Issue",
      "Top-Up Enquiry",
    ],
  },
  {
    value: "Account Support",
    description: "Assistance with accounts already purchased from Team Fury (login, access, security).",
    icon: "account",
    department: "Support Team",
    subcategories: [
      "Login Issue",
      "Account Access Issue",
      "Email Change Assistance",
      "Account Information Issue",
      "Other Account Issues",
    ],
  },
  {
    value: "Trade / Exchange",
    description: "Account trade offers, exchange status, and valuations.",
    icon: "trade",
    department: "Management",
    subcategories: [
      "Account Exchange",
      "Trade Offer",
      "Trade Status",
      "Trade Issue",
    ],
  },
  {
    value: "Refund / Cancellation",
    description: "Refund requests, order cancellations, and duplicate payment resolution.",
    icon: "revoke",
    department: "Management",
    subcategories: [
      "Refund Request",
      "Order Cancellation",
      "Duplicate Payment",
      "Refund Status",
    ],
  },
  {
    value: "General Enquiry",
    description: "General questions, product inquiries, feedback, partnerships, and suggestions.",
    icon: "question",
    department: "General Support",
    subcategories: [
      "General Question",
      "Product Enquiry",
      "Partnership",
      "Feedback",
      "Suggestions",
    ],
  },
  {
    value: "Report an Issue / Complaint",
    description: "Report service complaints, suspicious activity, staff conduct, or critical bugs.",
    icon: "ban",
    department: "Management",
    subcategories: [
      "Service Complaint",
      "Suspicious Activity",
      "Staff Complaint",
      "Other Issues",
    ],
  },
] as const;

export const CATEGORIES = CATEGORY_DEFINITIONS.map((c) => ({
  value: c.value,
  description: c.description,
  icon: c.icon,
}));

export type TicketCategory = (typeof CATEGORY_DEFINITIONS)[number]["value"];

export const CATEGORY_VALUES = CATEGORY_DEFINITIONS.map((c) => c.value) as [
  TicketCategory,
  ...TicketCategory[],
];

// Department lookup map
export const CATEGORY_DEPARTMENT_MAP: Record<TicketCategory, SupportDepartment> = {
  "Account Purchase": "Sales Team",
  "VP Top-Up": "Top-Up Team",
  "Account Support": "Support Team",
  "Trade / Exchange": "Management",
  "Refund / Cancellation": "Management",
  "General Enquiry": "General Support",
  "Report an Issue / Complaint": "Management",
};

export const STATUSES = [
  "Open",
  "In Progress",
  "Waiting for Customer",
  "Waiting for Support",
  "Resolved",
  "Closed",
] as const;

export type TicketStatus = (typeof STATUSES)[number] | "Awaiting User"; // Awaiting User kept for backward compatibility

export const STATUS_STYLES: Record<string, string> = {
  Open: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  "In Progress": "border-amber-500/40 bg-amber-500/10 text-amber-300",
  "Waiting for Customer": "border-violet-500/40 bg-violet-500/10 text-violet-300",
  "Waiting for Support": "border-blue-500/40 bg-blue-500/10 text-blue-300",
  "Awaiting User": "border-violet-500/40 bg-violet-500/10 text-violet-300",
  Resolved: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  Closed: "border-zinc-600/50 bg-zinc-700/20 text-zinc-400",
};

export const PRIORITIES = ["Low", "Normal", "High", "Urgent"] as const;

export type TicketPriority = (typeof PRIORITIES)[number];

export const PRIORITY_STYLES: Record<TicketPriority, string> = {
  Low: "border-zinc-600/50 bg-zinc-800/60 text-zinc-400",
  Normal: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  High: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Urgent: "border-red-500/50 bg-red-500/15 text-red-300 shadow-[0_0_12px_rgba(239,68,68,0.4)]",
};

export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const TICKETS_PER_HOUR = 8;

export function isTicketCategory(value: unknown): value is TicketCategory {
  return (
    typeof value === "string" &&
    (CATEGORY_DEFINITIONS as readonly { value: string }[]).some((c) => c.value === value)
  );
}

export function isTicketStatus(value: unknown): value is TicketStatus {
  return typeof value === "string" && (
    (STATUSES as readonly string[]).includes(value) || value === "Awaiting User"
  );
}

export function isTicketPriority(value: unknown): value is TicketPriority {
  return typeof value === "string" && (PRIORITIES as readonly string[]).includes(value);
}

export function getSubcategoriesForCategory(category: string): string[] {
  const match = CATEGORY_DEFINITIONS.find((c) => c.value === category);
  return match ? [...match.subcategories] : [];
}

export function getDepartmentForCategory(category: string): SupportDepartment {
  const match = CATEGORY_DEFINITIONS.find((c) => c.value === category);
  return match?.department ?? "General Support";
}
