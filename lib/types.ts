import type {
  SupportDepartment,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from "@/lib/constants";

export interface Attachment {
  path: string;
  name: string;
  size: number;
  type: string;
}

export interface TicketRow {
  id: string;
  ticket_code: string;
  user_id: string;
  user_email: string;
  user_name: string | null;
  category: TicketCategory;
  subcategory: string | null;
  department: SupportDepartment;
  assigned_to: string | null;
  assigned_to_name: string | null;
  assigned_to_email: string | null;
  subject: string;
  description: string;

  // Dynamic fields
  order_id: string | null;
  product_name: string | null;
  payment_reference: string | null;
  riot_id: string | null;
  region: string | null;
  vp_package: string | null;
  trade_reference: string | null;
  account_reference: string | null;
  refund_reason: string | null;
  item_name: string | null;
  ban_reason: string | null;
  appeal_statement: string | null;

  status: TicketStatus;
  priority: TicketPriority;
  resolution_message: string | null;
  resolved_at: string | null;
  resolved_by: string | null;
  first_responded_at: string | null;
  closed_at: string | null;
  closed_by: string | null;
  reopened_at: string | null;
  reopened_by: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
}

export interface TicketMessageRow {
  id: string;
  ticket_id: string;
  author_id: string;
  author_role: "user" | "admin";
  author_name: string | null;
  body: string;
  is_internal: boolean;
  attachments: Attachment[] | null;
  created_at: string;
}

export interface MessageWithUrls extends TicketMessageRow {
  attachmentUrls: { url: string | null; name: string; type: string }[];
}

export interface TicketActivityLog {
  id: string;
  ticket_id: string;
  actor_id: string;
  actor_name: string | null;
  actor_role: "customer" | "staff" | "system";
  action:
    | "created"
    | "status_change"
    | "priority_change"
    | "department_transfer"
    | "assigned"
    | "unassigned"
    | "internal_note"
    | "resolved"
    | "closed"
    | "reopened";
  old_value: string | null;
  new_value: string | null;
  notes: string | null;
  created_at: string;
}

export interface StaffMember {
  id: string;
  user_id: string;
  name: string;
  email: string;
  department: string;
  role: "staff" | "manager" | "admin";
  is_active: boolean;
  created_at: string;
}

export interface TicketDetail extends TicketRow {
  messages: MessageWithUrls[];
  activityLogs?: TicketActivityLog[];
}

export interface TicketListItem {
  id: string;
  ticket_code: string;
  category: TicketCategory;
  subcategory?: string | null;
  department?: string;
  subject: string;
  status: TicketStatus;
  priority: TicketPriority;
  created_at: string;
  updated_at: string;
  last_message_at: string;
  user_email?: string;
  user_name?: string | null;
  assigned_to_name?: string | null;
}

export interface UserNotificationRow {
  id: string;
  user_id: string;
  ticket_id: string | null;
  type:
    | "ticket_created"
    | "admin_reply"
    | "info_requested"
    | "ticket_resolved"
    | "ticket_closed"
    | "status_changed";
  title: string;
  body: string | null;
  is_read: boolean;
  created_at: string;
  ticket: { ticket_code: string } | null;
}

export interface AdminNotificationRow {
  id: string;
  ticket_id: string | null;
  type: "new_ticket" | "user_reply" | "user_reopen" | "urgent_ticket";
  title: string;
  body: string | null;
  is_read: boolean;
  created_at: string;
  ticket: { ticket_code: string } | null;
}

export interface NotificationResponse<T> {
  notifications: T[];
  unreadCount: number;
}

export interface AdminTicketFilters {
  status?: TicketStatus;
  category?: TicketCategory;
  subcategory?: string;
  priority?: TicketPriority;
  department?: string;
  assignedTo?: string;
  q?: string;
  sort?: "newest" | "oldest" | "updated";
}

export interface TicketAnalytics {
  total: number;
  open: number;
  inProgress: number;
  waitingForCustomer: number;
  waitingForSupport: number;
  resolved: number;
  closed: number;
  unassigned: number;
  urgent: number;
  avgFirstResponseMinutes: number | null;
  avgResolutionHours: number | null;
  byCategory: Record<string, number>;
  byDepartment: Record<string, number>;
  byStatus: Record<string, number>;
  createdPerDay: { date: string; count: number }[];
  staffWorkload?: { name: string; activeTickets: number; totalAssigned: number }[];
}
