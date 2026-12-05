import "server-only";

import type { SessionUser } from "@/lib/auth";
import {
  getDepartmentForCategory,
  TICKETS_PER_HOUR,
  type SupportDepartment,
} from "@/lib/constants";
import { HttpError } from "@/lib/http";
import {
  getAdminEmails,
  getAdminNotifyEmail,
  renderTicketEmail,
  sendMail,
} from "@/lib/mail";
import { sendDiscordTicketWebhook } from "@/lib/discord";
import {
  createAdminNotification,
  createUserNotification,
} from "@/lib/notifications";
import {
  removeAttachments,
  signAttachments,
  uploadAttachments,
  type PreparedImage,
} from "@/lib/storage";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type {
  AdminTicketFilters,
  MessageWithUrls,
  StaffMember,
  TicketActivityLog,
  TicketAnalytics,
  TicketDetail,
  TicketListItem,
  TicketMessageRow,
  TicketRow,
} from "@/lib/types";
import {
  sanitizeSingleLine,
  type AdminTicketUpdate,
  type TicketCreateInput,
} from "@/lib/validation";

const ADMIN_TICKET_PAGE_SIZE = 20;
const DEFAULT_RESOLUTION_MESSAGE =
  "Your ticket has been reviewed and marked as resolved. If you require further assistance, you can reply here to reopen it.";

export interface AdminTicketListResult {
  items: TicketListItem[];
  total: number;
  page: number;
  pageSize: number;
}

function fail(message: string): never {
  throw new HttpError(500, message);
}

async function quietly(label: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (error) {
    console.error(`[tickets] side effect failed (${label}):`, error);
  }
}

async function recordActivityLog(params: {
  ticketId: string;
  actorId: string;
  actorName: string | null;
  actorRole: "customer" | "staff" | "system";
  action: TicketActivityLog["action"];
  oldValue?: string | null;
  newValue?: string | null;
  notes?: string | null;
}) {
  const supabase = getSupabaseAdmin();
  await quietly("activity log", async () => {
    await supabase.from("ticket_activity_logs").insert({
      ticket_id: params.ticketId,
      actor_id: params.actorId,
      actor_name: params.actorName,
      actor_role: params.actorRole,
      action: params.action,
      old_value: params.oldValue ?? null,
      new_value: params.newValue ?? null,
      notes: params.notes ?? null,
    });
  });
}

async function hydrateMessages(messages: TicketMessageRow[]): Promise<MessageWithUrls[]> {
  const paths = messages.flatMap((message) =>
    (message.attachments ?? []).map((attachment) => attachment.path),
  );
  const signed = await signAttachments(paths);

  return messages.map((message) => {
    const attachments = message.attachments ?? [];
    return {
      ...message,
      attachments,
      attachmentUrls: attachments.map((attachment) => ({
        url: signed.get(attachment.path) ?? null,
        name: attachment.name,
        type: attachment.type,
      })),
    };
  });
}

export async function listUserTickets(
  userId: string,
  searchQuery?: string,
): Promise<TicketListItem[]> {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("tickets")
    .select(
      "id, ticket_code, category, subcategory, department, subject, status, priority, created_at, updated_at, last_message_at",
    )
    .eq("user_id", userId);

  if (searchQuery && searchQuery.trim()) {
    const q = searchQuery.trim();
    query = query.or(`ticket_code.ilike.%${q}%,subject.ilike.%${q}%`);
  }

  const { data, error } = await query
    .order("updated_at", { ascending: false })
    .limit(200);

  if (error) fail("Could not load your tickets.");
  return (data ?? []) as TicketListItem[];
}

export async function getUserTicket(
  userId: string,
  ticketCode: string,
): Promise<TicketDetail | null> {
  const supabase = getSupabaseAdmin();

  const { data: ticket, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("ticket_code", ticketCode.toUpperCase())
    .eq("user_id", userId)
    .maybeSingle();

  if (error) fail("Could not load this ticket.");
  if (!ticket) return null;

  // Customers NEVER see internal admin notes
  const { data: messages, error: messagesError } = await supabase
    .from("ticket_messages")
    .select("*")
    .eq("ticket_id", (ticket as TicketRow).id)
    .eq("is_internal", false)
    .order("created_at", { ascending: true });

  if (messagesError) fail("Could not load the conversation.");

  return {
    ...(ticket as TicketRow),
    messages: await hydrateMessages((messages ?? []) as TicketMessageRow[]),
  };
}

export async function getAdminTicket(ticketCode: string): Promise<TicketDetail | null> {
  const supabase = getSupabaseAdmin();

  const { data: ticket, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("ticket_code", ticketCode.toUpperCase())
    .maybeSingle();

  if (error) fail("Could not load this ticket.");
  if (!ticket) return null;

  // Admins see all messages including internal staff notes
  const [{ data: messages, error: messagesError }, { data: logs }] = await Promise.all([
    supabase
      .from("ticket_messages")
      .select("*")
      .eq("ticket_id", (ticket as TicketRow).id)
      .order("created_at", { ascending: true }),
    supabase
      .from("ticket_activity_logs")
      .select("*")
      .eq("ticket_id", (ticket as TicketRow).id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (messagesError) fail("Could not load the conversation.");

  return {
    ...(ticket as TicketRow),
    messages: await hydrateMessages((messages ?? []) as TicketMessageRow[]),
    activityLogs: (logs ?? []) as TicketActivityLog[],
  };
}

export async function listAdminTickets(
  filters: AdminTicketFilters,
  page = 1,
): Promise<AdminTicketListResult> {
  const supabase = getSupabaseAdmin();
  const safePage = Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1);
  const from = (safePage - 1) * ADMIN_TICKET_PAGE_SIZE;
  const to = from + ADMIN_TICKET_PAGE_SIZE - 1;

  let query = supabase
    .from("tickets")
    .select(
      "id, ticket_code, category, subcategory, department, subject, status, priority, created_at, updated_at, last_message_at, user_email, user_name, assigned_to_name",
      { count: "exact" },
    );

  if (filters.status) query = query.eq("status", filters.status);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.subcategory) query = query.eq("subcategory", filters.subcategory);
  if (filters.priority) query = query.eq("priority", filters.priority);
  if (filters.department) query = query.eq("department", filters.department);
  if (filters.assignedTo) {
    if (filters.assignedTo === "unassigned") {
      query = query.is("assigned_to", null);
    } else {
      query = query.eq("assigned_to", filters.assignedTo);
    }
  }

  if (filters.q) {
    query = query.or(
      `ticket_code.ilike.%${filters.q}%,user_email.ilike.%${filters.q}%,user_name.ilike.%${filters.q}%,subject.ilike.%${filters.q}%`,
    );
  }

  const sortColumn =
    filters.sort === "updated"
      ? "updated_at"
      : filters.sort === "oldest"
        ? "created_at"
        : "created_at";
  const ascending = filters.sort === "oldest";

  query = query.order(sortColumn, { ascending }).range(from, to);

  const { data, error, count } = await query;
  if (error) fail("Could not load tickets.");

  return {
    items: (data ?? []) as TicketListItem[],
    total: count ?? 0,
    page: safePage,
    pageSize: ADMIN_TICKET_PAGE_SIZE,
  };
}

async function assertRateLimit(userId: string) {
  const supabase = getSupabaseAdmin();
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error } = await supabase
    .from("tickets")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);

  if (error) fail("Could not verify your ticket limit.");
  if ((count ?? 0) >= TICKETS_PER_HOUR) {
    throw new HttpError(
      429,
      `You can create up to ${TICKETS_PER_HOUR} tickets per hour. Please wait before creating another.`,
    );
  }
}

export async function createTicket(
  user: SessionUser,
  input: TicketCreateInput,
  images: PreparedImage[],
): Promise<TicketRow> {
  await assertRateLimit(user.id);

  const autoDepartment = getDepartmentForCategory(input.category);
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("tickets")
    .insert({
      user_id: user.id,
      user_email: user.email,
      user_name: user.name,
      category: input.category,
      subcategory: input.subcategory,
      department: autoDepartment,
      subject: input.subject,
      description: input.description,

      // Dynamic fields
      order_id: input.orderId || null,
      product_name: input.productName || null,
      payment_reference: input.paymentReference || null,
      riot_id: input.riotId || null,
      region: input.region || null,
      vp_package: input.vpPackage || null,
      trade_reference: input.tradeReference || null,
      account_reference: input.accountReference || null,
      refund_reason: input.refundReason || null,

      // Legacy compatibility
      item_name: input.itemName || input.productName || null,
      ban_reason: input.banReason || null,
      appeal_statement: input.appealStatement || null,

      status: "Open",
      priority: "Normal",
    })
    .select("*")
    .single();

  if (error || !data) {
    console.error("[tickets] create failed:", error?.message);
    throw new HttpError(500, "Could not create your ticket. Please try again.");
  }

  const ticket = data as TicketRow;
  let uploadedPaths: string[] = [];

  try {
    const attachments = await uploadAttachments(ticket.id, images);
    uploadedPaths = attachments.map((attachment) => attachment.path);

    const { error: messageError } = await supabase.from("ticket_messages").insert({
      ticket_id: ticket.id,
      author_id: user.id,
      author_role: "user",
      author_name: user.name,
      body: input.description,
      is_internal: false,
      attachments,
    });

    if (messageError) {
      console.error("[tickets] initial message failed:", messageError.message);
      throw new HttpError(500, "Could not save your ticket message. Please try again.");
    }
  } catch (error) {
    await removeAttachments(uploadedPaths);
    await supabase.from("tickets").delete().eq("id", ticket.id);
    throw error;
  }

  // Audit activity log
  await recordActivityLog({
    ticketId: ticket.id,
    actorId: user.id,
    actorName: user.name,
    actorRole: "customer",
    action: "created",
    notes: `Ticket created in category "${ticket.category} / ${ticket.subcategory}" routed to "${ticket.department}".`,
  });

  // User notification (ticket created confirmation)
  await quietly("new ticket user notification", () =>
    createUserNotification({
      userId: user.id,
      ticketId: ticket.id,
      type: "ticket_created",
      title: `Ticket ${ticket.ticket_code} created successfully`,
      body: `Assigned to ${ticket.department}. We will notify you when staff replies.`,
    }),
  );

  // Admin notification
  await quietly("new ticket admin notification", () =>
    createAdminNotification({
      ticketId: ticket.id,
      type: ticket.priority === "Urgent" ? "urgent_ticket" : "new_ticket",
      title: `${ticket.priority === "Urgent" ? "[URGENT] " : ""}New [${ticket.department}] Ticket ${ticket.ticket_code}`,
      body: `${user.name}: ${sanitizeSingleLine(ticket.subject, 180)}`,
    }),
  );

  // Customer confirmation email
  if (user.email) {
    await quietly("customer ticket confirmation email", () =>
      sendMail(
        user.email,
        `[${ticket.ticket_code}] Support Ticket Received — ${ticket.subject}`,
        renderTicketEmail({
          heading: "Your Support Ticket Has Been Received",
          intro: `Hi ${user.name}, we have received your request and routed it to our ${ticket.department}. A specialist will review your case shortly.`,
          ticketCode: ticket.ticket_code,
          audience: "user",
          message: input.description,
          meta: [
            { label: "Ticket ID", value: ticket.ticket_code },
            { label: "Category", value: `${ticket.category} → ${ticket.subcategory || "General"}` },
            { label: "Department", value: ticket.department },
            { label: "Priority", value: ticket.priority },
          ],
        }),
      ),
    );
  }

  // Admin notification email
  const adminRecipients = Array.from(
    new Set(
      [
        getAdminNotifyEmail(),
        "teamfury.store@gmail.com",
        ...getAdminEmails(),
      ].filter(Boolean) as string[],
    ),
  );

  const extraMeta: { label: string; value: string }[] = [];
  if (ticket.vp_package) extraMeta.push({ label: "VP Package", value: ticket.vp_package });
  if (ticket.riot_id) extraMeta.push({ label: "Riot ID", value: ticket.riot_id });
  if (ticket.region) extraMeta.push({ label: "Region", value: ticket.region });
  if (ticket.product_name) extraMeta.push({ label: "Product / Account", value: ticket.product_name });

  for (const recipient of adminRecipients) {
    await quietly(`admin new ticket email to ${recipient}`, () =>
      sendMail(
        recipient,
        `[${ticket.ticket_code}] ${ticket.priority === "Urgent" ? "[URGENT] " : ""}New ${ticket.category} ticket (${ticket.department})`,
        renderTicketEmail({
          heading: `${ticket.priority === "Urgent" ? "Urgent Support Ticket Received" : "New Support Ticket Received"}`,
          intro: `${user.name} (${user.email}) submitted ticket ${ticket.ticket_code}.`,
          ticketCode: ticket.ticket_code,
          audience: "admin",
          message: input.description,
          meta: [
            { label: "Ticket ID", value: ticket.ticket_code },
            { label: "Category", value: `${ticket.category} → ${ticket.subcategory || "General"}` },
            { label: "Department", value: ticket.department },
            { label: "Priority", value: ticket.priority },
            { label: "Customer", value: user.email || user.id },
            ...extraMeta,
          ],
        }),
      ),
    );
  }

  // Admin Discord webhook alert
  await quietly("admin new ticket discord webhook", () =>
    sendDiscordTicketWebhook({
      title: `${ticket.priority === "Urgent" ? "[URGENT] " : ""}New Ticket #${ticket.ticket_code} — ${ticket.subject}`,
      description: input.description,
      ticketCode: ticket.ticket_code,
      color: ticket.priority === "Urgent" ? 0xdc2626 : 0xef4444,
      fields: [
        { name: "Category", value: `${ticket.category}${ticket.subcategory ? ` → ${ticket.subcategory}` : ""}` },
        { name: "Department", value: ticket.department },
        { name: "Priority", value: ticket.priority },
        ...extraMeta.map((m) => ({ name: m.label, value: m.value, inline: true })),
        { name: "Customer", value: `${user.name} (${user.email || user.id})`, inline: false },
      ],
    }),
  );

  return ticket;
}

export async function addUserReply(
  user: SessionUser,
  ticketCode: string,
  body: string,
  images: PreparedImage[],
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data: ticketData, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("ticket_code", ticketCode.toUpperCase())
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) fail("Could not load this ticket.");
  if (!ticketData) throw new HttpError(404, "Ticket not found.");
  const ticket = ticketData as TicketRow;

  if (ticket.status === "Closed") {
    throw new HttpError(409, "This ticket is closed. Please reopen it or open a new ticket.");
  }

  let attachments: Awaited<ReturnType<typeof uploadAttachments>> = [];
  try {
    attachments = await uploadAttachments(ticket.id, images);

    const { error: messageError } = await supabase.from("ticket_messages").insert({
      ticket_id: ticket.id,
      author_id: user.id,
      author_role: "user",
      author_name: user.name,
      body,
      is_internal: false,
      attachments,
    });

    if (messageError) {
      console.error("[tickets] user reply failed:", messageError.message);
      throw new HttpError(500, "Could not post your reply. Please try again.");
    }
  } catch (error) {
    await removeAttachments(attachments.map((attachment) => attachment.path));
    throw error;
  }

  const now = new Date().toISOString();
  const wasResolved = ticket.status === "Resolved";

  // Automated status update: Customer replies -> Waiting for Support
  const nextStatus = "Waiting for Support";

  const patch: Record<string, unknown> = {
    status: nextStatus,
    last_message_at: now,
    updated_at: now,
  };

  if (wasResolved) {
    patch.reopened_at = now;
    patch.reopened_by = user.id;
    patch.resolved_at = null;
    patch.resolved_by = null;
    patch.resolution_message = null;
  }

  const { error: updateError } = await supabase.from("tickets").update(patch).eq("id", ticket.id);
  if (updateError) console.error("[tickets] status update after reply failed:", updateError.message);

  // Activity log
  await recordActivityLog({
    ticketId: ticket.id,
    actorId: user.id,
    actorName: user.name,
    actorRole: "customer",
    action: wasResolved ? "reopened" : "status_change",
    oldValue: ticket.status,
    newValue: nextStatus,
    notes: wasResolved ? "Customer reopened ticket via reply." : "Customer replied.",
  });

  // Admin notification
  await quietly("user reply admin notification", () =>
    createAdminNotification({
      ticketId: ticket.id,
      type: wasResolved ? "user_reopen" : "user_reply",
      title: `${ticket.ticket_code} · ${user.name} replied`,
      body: sanitizeSingleLine(body, 180),
    }),
  );

  const adminEmail = getAdminNotifyEmail();
  const staffRecipients = new Set<string>();
  if (adminEmail) staffRecipients.add(adminEmail);
  if (ticket.assigned_to_email) staffRecipients.add(ticket.assigned_to_email);

  for (const recipient of staffRecipients) {
    await quietly("staff reply notification email", () =>
      sendMail(
        recipient,
        `[${ticket.ticket_code}] ${wasResolved ? "Customer reopened ticket" : "Customer replied"}`,
        renderTicketEmail({
          heading: wasResolved ? "Ticket Reopened by Customer" : "Customer Sent a Reply",
          intro: `${user.name} (${user.email}) replied to ticket ${ticket.ticket_code}.`,
          ticketCode: ticket.ticket_code,
          audience: "admin",
          message: body,
          meta: [
            { label: "Category", value: ticket.category },
            { label: "Status", value: nextStatus },
            { label: "Department", value: ticket.department },
            { label: "Assigned To", value: ticket.assigned_to_name || "Unassigned" },
          ],
        }),
      ),
    );
  }

  await quietly("staff reply discord webhook", () =>
    sendDiscordTicketWebhook({
      title: `${wasResolved ? "Ticket Reopened" : "Customer Replied"} — #${ticket.ticket_code}`,
      description: body,
      ticketCode: ticket.ticket_code,
      color: wasResolved ? 0xf59e0b : 0x3b82f6,
      fields: [
        { name: "Customer", value: `${user.name} (${user.email || user.id})` },
        { name: "Status", value: nextStatus },
        { name: "Assigned To", value: ticket.assigned_to_name || "Unassigned" },
      ],
    }),
  );
}

export async function addAdminReply(
  admin: SessionUser,
  ticketCode: string,
  body: string,
  isInternal: boolean,
  images: PreparedImage[],
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data: ticketData, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("ticket_code", ticketCode.toUpperCase())
    .maybeSingle();

  if (error) fail("Could not load this ticket.");
  if (!ticketData) throw new HttpError(404, "Ticket not found.");
  const ticket = ticketData as TicketRow;

  if (ticket.status === "Closed" && !isInternal) {
    throw new HttpError(409, "Please reopen this ticket before sending a public reply to the customer.");
  }

  let attachments: Awaited<ReturnType<typeof uploadAttachments>> = [];
  try {
    attachments = await uploadAttachments(ticket.id, images);

    const { error: messageError } = await supabase.from("ticket_messages").insert({
      ticket_id: ticket.id,
      author_id: admin.id,
      author_role: "admin",
      author_name: admin.name,
      body,
      is_internal: isInternal,
      attachments,
    });

    if (messageError) {
      console.error("[tickets] admin reply failed:", messageError.message);
      throw new HttpError(500, "Could not post the message. Please try again.");
    }
  } catch (error) {
    await removeAttachments(attachments.map((attachment) => attachment.path));
    throw error;
  }

  const now = new Date().toISOString();

  if (isInternal) {
    // Record internal note in activity log
    await recordActivityLog({
      ticketId: ticket.id,
      actorId: admin.id,
      actorName: admin.name,
      actorRole: "staff",
      action: "internal_note",
      notes: "Internal staff note added.",
    });
    return;
  }

  // Public reply to customer
  const patch: Record<string, unknown> = {
    last_message_at: now,
    updated_at: now,
  };

  // If this is the first staff response, record first_responded_at
  if (!ticket.first_responded_at) {
    patch.first_responded_at = now;
  }

  // Lifecycle update: staff replied -> Waiting for Customer
  if (ticket.status === "Open" || ticket.status === "Waiting for Support") {
    patch.status = "Waiting for Customer";
  }

  // Auto-assign staff if currently unassigned
  if (!ticket.assigned_to) {
    patch.assigned_to = admin.id;
    patch.assigned_to_name = admin.name;
    patch.assigned_to_email = admin.email;
  }

  const { error: updateError } = await supabase
    .from("tickets")
    .update(patch)
    .eq("id", ticket.id);

  if (updateError) {
    console.error("[tickets] status update after admin reply failed:", updateError.message);
  }

  await recordActivityLog({
    ticketId: ticket.id,
    actorId: admin.id,
    actorName: admin.name,
    actorRole: "staff",
    action: "status_change",
    oldValue: ticket.status,
    newValue: (patch.status as string) || ticket.status,
    notes: `Staff reply sent by ${admin.name}.`,
  });

  // Notify customer
  await quietly("admin reply user notification", () =>
    createUserNotification({
      userId: ticket.user_id,
      ticketId: ticket.id,
      type: "admin_reply",
      title: `Team Fury Staff replied to ${ticket.ticket_code}`,
      body: sanitizeSingleLine(body, 180),
    }),
  );

  if (ticket.user_email) {
    await sendMail(
      ticket.user_email,
      `[${ticket.ticket_code}] Team Fury Support replied to your ticket`,
      renderTicketEmail({
        heading: "New reply from Team Fury Support",
        intro: `${admin.name} from the ${ticket.department} replied to your ticket.`,
        ticketCode: ticket.ticket_code,
        audience: "user",
        message: body,
        meta: [
          { label: "Ticket", value: ticket.ticket_code },
          { label: "Category", value: ticket.category },
          { label: "Subject", value: ticket.subject },
          { label: "Department", value: ticket.department },
        ],
      }),
    );
  }
}

export async function customerCloseTicket(
  user: SessionUser,
  ticketCode: string,
): Promise<TicketRow> {
  const supabase = getSupabaseAdmin();
  const { data: ticketData, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("ticket_code", ticketCode.toUpperCase())
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !ticketData) throw new HttpError(404, "Ticket not found.");
  const ticket = ticketData as TicketRow;

  if (ticket.status === "Closed") return ticket;

  const now = new Date().toISOString();
  const { data: updated, error: updateError } = await supabase
    .from("tickets")
    .update({
      status: "Closed",
      closed_at: now,
      closed_by: user.id,
      updated_at: now,
    })
    .eq("id", ticket.id)
    .select("*")
    .single();

  if (updateError || !updated) throw new HttpError(500, "Could not close ticket.");

  await recordActivityLog({
    ticketId: ticket.id,
    actorId: user.id,
    actorName: user.name,
    actorRole: "customer",
    action: "closed",
    oldValue: ticket.status,
    newValue: "Closed",
    notes: "Customer closed the ticket.",
  });

  if (ticket.user_email) {
    await quietly("customer close ticket email", () =>
      sendMail(
        ticket.user_email,
        `[${ticket.ticket_code}] Support Ticket Closed`,
        renderTicketEmail({
          heading: "Ticket Successfully Closed",
          intro: `Hi ${user.name}, you have closed support ticket ${ticket.ticket_code}. If you need anything else, you can reopen it or open a new ticket.`,
          ticketCode: ticket.ticket_code,
          audience: "user",
          meta: [
            { label: "Ticket ID", value: ticket.ticket_code },
            { label: "Category", value: ticket.category },
            { label: "Status", value: "Closed" },
          ],
        }),
      ),
    );
  }

  return updated as TicketRow;
}

export async function customerReopenTicket(
  user: SessionUser,
  ticketCode: string,
): Promise<TicketRow> {
  const supabase = getSupabaseAdmin();
  const { data: ticketData, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("ticket_code", ticketCode.toUpperCase())
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !ticketData) throw new HttpError(404, "Ticket not found.");
  const ticket = ticketData as TicketRow;

  const now = new Date().toISOString();
  const { data: updated, error: updateError } = await supabase
    .from("tickets")
    .update({
      status: "Waiting for Support",
      reopened_at: now,
      reopened_by: user.id,
      resolved_at: null,
      resolved_by: null,
      closed_at: null,
      closed_by: null,
      resolution_message: null,
      updated_at: now,
    })
    .eq("id", ticket.id)
    .select("*")
    .single();

  if (updateError || !updated) throw new HttpError(500, "Could not reopen ticket.");

  await recordActivityLog({
    ticketId: ticket.id,
    actorId: user.id,
    actorName: user.name,
    actorRole: "customer",
    action: "reopened",
    oldValue: ticket.status,
    newValue: "Waiting for Support",
    notes: "Customer reopened ticket.",
  });

  await quietly("reopen notification", () =>
    createAdminNotification({
      ticketId: ticket.id,
      type: "user_reopen",
      title: `${ticket.ticket_code} reopened by customer`,
      body: `${user.name} reopened ticket ${ticket.ticket_code}.`,
    }),
  );

  const adminEmail = getAdminNotifyEmail();
  const staffRecipients = new Set<string>();
  if (adminEmail) staffRecipients.add(adminEmail);
  if (ticket.assigned_to_email) staffRecipients.add(ticket.assigned_to_email);

  for (const recipient of staffRecipients) {
    await quietly("reopen staff notification email", () =>
      sendMail(
        recipient,
        `[${ticket.ticket_code}] Customer Reopened Ticket`,
        renderTicketEmail({
          heading: "Ticket Reopened by Customer",
          intro: `${user.name} (${user.email}) reopened ticket ${ticket.ticket_code}.`,
          ticketCode: ticket.ticket_code,
          audience: "admin",
          meta: [
            { label: "Ticket ID", value: ticket.ticket_code },
            { label: "Category", value: ticket.category },
            { label: "Department", value: ticket.department },
            { label: "Status", value: "Waiting for Support" },
          ],
        }),
      ),
    );
  }

  await quietly("reopen discord webhook", () =>
    sendDiscordTicketWebhook({
      title: `Ticket Reopened by Customer — #${ticket.ticket_code}`,
      ticketCode: ticket.ticket_code,
      color: 0xf59e0b,
      fields: [
        { name: "Customer", value: `${user.name} (${user.email || user.id})` },
        { name: "Category", value: ticket.category },
        { name: "Status", value: "Waiting for Support" },
      ],
    }),
  );

  return updated as TicketRow;
}

export async function updateAdminTicket(
  admin: SessionUser,
  ticketCode: string,
  update: AdminTicketUpdate,
): Promise<TicketRow> {
  const supabase = getSupabaseAdmin();
  const { data: ticketData, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("ticket_code", ticketCode.toUpperCase())
    .maybeSingle();

  if (error) fail("Could not load this ticket.");
  if (!ticketData) throw new HttpError(404, "Ticket not found.");
  const ticket = ticketData as TicketRow;

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = {};

  if (update.priority && update.priority !== ticket.priority) {
    patch.priority = update.priority;
    await recordActivityLog({
      ticketId: ticket.id,
      actorId: admin.id,
      actorName: admin.name,
      actorRole: "staff",
      action: "priority_change",
      oldValue: ticket.priority,
      newValue: update.priority,
    });
  }

  if (update.department && update.department !== ticket.department) {
    patch.department = update.department;
    await recordActivityLog({
      ticketId: ticket.id,
      actorId: admin.id,
      actorName: admin.name,
      actorRole: "staff",
      action: "department_transfer",
      oldValue: ticket.department,
      newValue: update.department,
      notes: `Ticket transferred from ${ticket.department} to ${update.department}.`,
    });
  }

  if (update.assignedTo !== undefined && update.assignedTo !== ticket.assigned_to) {
    patch.assigned_to = update.assignedTo || null;
    patch.assigned_to_name = update.assignedToName || null;
    patch.assigned_to_email = update.assignedToEmail || null;
    await recordActivityLog({
      ticketId: ticket.id,
      actorId: admin.id,
      actorName: admin.name,
      actorRole: "staff",
      action: update.assignedTo ? "assigned" : "unassigned",
      oldValue: ticket.assigned_to_name || "Unassigned",
      newValue: update.assignedToName || "Unassigned",
      notes: update.assignedTo
        ? `Assigned to ${update.assignedToName}.`
        : "Ticket assignment cleared.",
    });
  }

  let becameResolved = false;
  let becameClosed = false;

  if (update.status && update.status !== ticket.status) {
    patch.status = update.status;

    if (update.status === "Resolved") {
      becameResolved = true;
      patch.resolved_at = now;
      patch.resolved_by = admin.id;
      patch.resolution_message =
        update.resolutionMessage || ticket.resolution_message || DEFAULT_RESOLUTION_MESSAGE;
    } else if (update.status === "Closed") {
      becameClosed = true;
      patch.closed_at = now;
      patch.closed_by = admin.id;
    } else if (ticket.status === "Resolved") {
      patch.resolved_at = null;
      patch.resolved_by = null;
      patch.resolution_message = null;
    }

    await recordActivityLog({
      ticketId: ticket.id,
      actorId: admin.id,
      actorName: admin.name,
      actorRole: "staff",
      action: update.status === "Resolved" ? "resolved" : update.status === "Closed" ? "closed" : "status_change",
      oldValue: ticket.status,
      newValue: update.status,
      notes: update.resolutionMessage || undefined,
    });
  } else if (update.status === "Resolved" && update.resolutionMessage) {
    patch.resolution_message = update.resolutionMessage;
  }

  if (Object.keys(patch).length === 0) {
    throw new HttpError(400, "No changes detected to save.");
  }

  patch.updated_at = now;

  const { data: updated, error: updateError } = await supabase
    .from("tickets")
    .update(patch)
    .eq("id", ticket.id)
    .select("*")
    .single();

  if (updateError || !updated) {
    console.error("[tickets] admin update failed:", updateError?.message);
    throw new HttpError(500, "Could not update the ticket.");
  }

  const updatedTicket = updated as TicketRow;

  if (becameResolved) {
    const resolution = updatedTicket.resolution_message || DEFAULT_RESOLUTION_MESSAGE;
    await quietly("resolved user notification", () =>
      createUserNotification({
        userId: ticket.user_id,
        ticketId: ticket.id,
        type: "ticket_resolved",
        title: `Ticket ${ticket.ticket_code} has been resolved`,
        body: sanitizeSingleLine(resolution, 180),
      }),
    );
    if (ticket.user_email) {
      await quietly("resolved user email", () =>
        sendMail(
          ticket.user_email,
          `[${ticket.ticket_code}] Your Ticket Has Been Resolved`,
          renderTicketEmail({
            heading: "Your Support Ticket Has Been Resolved",
            intro: `Team Fury Support has resolved your issue. Please review the resolution below. If you need any further assistance, you can reply directly to reopen this case.`,
            ticketCode: ticket.ticket_code,
            audience: "user",
            message: resolution,
            meta: [
              { label: "Ticket ID", value: ticket.ticket_code },
              { label: "Status", value: "Resolved" },
              { label: "Department", value: updatedTicket.department },
              { label: "Specialist", value: admin.name || "Support Staff" },
            ],
          }),
        ),
      );
    }

    await quietly("resolved discord webhook", () =>
      sendDiscordTicketWebhook({
        title: `Ticket Resolved — #${ticket.ticket_code}`,
        description: resolution,
        ticketCode: ticket.ticket_code,
        color: 0x10b981,
        fields: [
          { name: "Resolved By", value: admin.name || "Support Staff" },
          { name: "Customer", value: ticket.user_email || ticket.user_id },
        ],
      }),
    );
  } else if (becameClosed) {
    await quietly("closed user notification", () =>
      createUserNotification({
        userId: ticket.user_id,
        ticketId: ticket.id,
        type: "ticket_closed",
        title: `Ticket ${ticket.ticket_code} closed`,
        body: "Your support ticket has been closed.",
      }),
    );
    if (ticket.user_email) {
      await quietly("closed user email", () =>
        sendMail(
          ticket.user_email,
          `[${ticket.ticket_code}] Support Ticket Closed`,
          renderTicketEmail({
            heading: "Your Support Ticket Has Been Closed",
            intro: `Ticket ${ticket.ticket_code} has been closed by Team Fury Support. If you need assistance with anything else, please open a new ticket anytime.`,
            ticketCode: ticket.ticket_code,
            audience: "user",
            meta: [
              { label: "Ticket ID", value: ticket.ticket_code },
              { label: "Status", value: "Closed" },
              { label: "Closed By", value: admin.name || "Support Staff" },
            ],
          }),
        ),
      );
    }
  } else if (update.status === "Waiting for Customer" && ticket.status !== "Waiting for Customer") {
    if (ticket.user_email) {
      await quietly("info requested user email", () =>
        sendMail(
          ticket.user_email,
          `[${ticket.ticket_code}] Action Required: Additional Information Needed`,
          renderTicketEmail({
            heading: "Additional Details Needed",
            intro: `${admin.name} from ${updatedTicket.department} is waiting for additional information to proceed with your ticket. Please log in and provide the details.`,
            ticketCode: ticket.ticket_code,
            audience: "user",
            meta: [
              { label: "Ticket ID", value: ticket.ticket_code },
              { label: "Status", value: "Waiting for Customer" },
              { label: "Department", value: updatedTicket.department },
            ],
          }),
        ),
      );
    }
  }

  // Notify newly assigned staff member (Email + Discord Webhook)
  if (update.assignedTo && update.assignedTo !== ticket.assigned_to) {
    const assigneeLabel = update.assignedToName || update.assignedToEmail || update.assignedTo;

    if (update.assignedToEmail) {
      await quietly("staff assigned email", () =>
        sendMail(
          update.assignedToEmail!,
          `[${ticket.ticket_code}] Ticket Assigned to You — ${ticket.subject}`,
          renderTicketEmail({
            heading: "Support Ticket Assigned to You",
            intro: `Ticket ${ticket.ticket_code} (${ticket.subject}) has been assigned to you by ${admin.name}.`,
            ticketCode: ticket.ticket_code,
            audience: "admin",
            message: ticket.description,
            meta: [
              { label: "Ticket ID", value: ticket.ticket_code },
              { label: "Assigned To", value: `${assigneeLabel} (${update.assignedToEmail})` },
              { label: "Customer", value: ticket.user_email },
              { label: "Department", value: updatedTicket.department },
              { label: "Priority", value: updatedTicket.priority },
            ],
          }),
        ),
      );
    }

    await quietly("staff assigned discord webhook", () =>
      sendDiscordTicketWebhook({
        title: `Ticket Assigned — #${ticket.ticket_code}`,
        description: `Assigned to **${assigneeLabel}**${update.assignedToEmail ? ` (${update.assignedToEmail})` : ""} by ${admin.name}.`,
        ticketCode: ticket.ticket_code,
        color: 0x8b5cf6,
        fields: [
          { name: "Assigned Specialist", value: assigneeLabel },
          { name: "Department", value: updatedTicket.department },
          { name: "Priority", value: updatedTicket.priority },
          { name: "Customer", value: ticket.user_email || ticket.user_id, inline: false },
        ],
      }),
    );
  }

  return updatedTicket;
}

export async function claimTicket(
  admin: SessionUser,
  ticketCode: string,
): Promise<TicketRow> {
  const supabase = getSupabaseAdmin();
  const { data: ticketData, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("ticket_code", ticketCode.toUpperCase())
    .maybeSingle();

  if (error) fail("Could not load this ticket.");
  if (!ticketData) throw new HttpError(404, "Ticket not found.");
  const ticket = ticketData as TicketRow;

  const now = new Date().toISOString();
  const nextStatus = ticket.status === "Open" ? "In Progress" : ticket.status;

  const { data: updated, error: updateError } = await supabase
    .from("tickets")
    .update({
      assigned_to: admin.id,
      assigned_to_name: admin.name,
      assigned_to_email: admin.email,
      status: nextStatus,
      updated_at: now,
    })
    .eq("id", ticket.id)
    .select("*")
    .single();

  if (updateError || !updated) {
    throw new HttpError(500, "Could not claim this ticket.");
  }

  // Record audit log
  await recordActivityLog({
    ticketId: ticket.id,
    actorId: admin.id,
    actorName: admin.name,
    actorRole: "staff",
    action: "assigned",
    oldValue: ticket.assigned_to_name || "Unassigned",
    newValue: admin.name,
    notes: `Ticket claimed by specialist ${admin.name}. Case moved to ${nextStatus}.`,
  });

  // Notify customer in-app
  await quietly("claim ticket customer notification", () =>
    createUserNotification({
      userId: ticket.user_id,
      ticketId: ticket.id,
      type: "status_changed",
      title: `Specialist assigned to ${ticket.ticket_code}`,
      body: `${admin.name} from ${ticket.department} has claimed your ticket and is now reviewing your case.`,
    }),
  );

  // Email customer (using their Clerk registration email)
  if (ticket.user_email) {
    await quietly("claim ticket customer email", () =>
      sendMail(
        ticket.user_email,
        `[${ticket.ticket_code}] Specialist Assigned to Your Ticket`,
        renderTicketEmail({
          heading: "Specialist Assigned to Your Ticket",
          intro: `Hi ${ticket.user_name || "there"}, ${admin.name} from our ${ticket.department} team has claimed your support ticket #${ticket.ticket_code} and is reviewing your request.`,
          ticketCode: ticket.ticket_code,
          audience: "user",
          message: `Specialist ${admin.name} has taken ownership of your case and will respond shortly. You can track updates anytime in the Player Portal.`,
          meta: [
            { label: "Ticket ID", value: ticket.ticket_code },
            { label: "Specialist", value: admin.name },
            { label: "Department", value: ticket.department },
            { label: "Status", value: nextStatus },
          ],
        }),
      ),
    );
  }

  await quietly("claim ticket discord webhook", () =>
    sendDiscordTicketWebhook({
      title: `Ticket Claimed — #${ticket.ticket_code}`,
      description: `${admin.name} claimed this ticket and moved status to ${nextStatus}.`,
      ticketCode: ticket.ticket_code,
      color: 0x3b82f6,
      fields: [
        { name: "Specialist", value: admin.name },
        { name: "Department", value: ticket.department },
        { name: "Customer", value: ticket.user_email || ticket.user_id },
      ],
    }),
  );

  return updated as TicketRow;
}

export async function deleteTicketByAdmin(
  admin: SessionUser,
  ticketCode: string,
): Promise<{ success: boolean }> {
  const supabase = getSupabaseAdmin();
  const { data: ticket, error } = await supabase
    .from("tickets")
    .select("id, ticket_code")
    .eq("ticket_code", ticketCode.toUpperCase())
    .maybeSingle();

  if (error || !ticket) throw new HttpError(404, "Ticket not found.");

  // Remove storage attachments
  const { data: messages } = await supabase
    .from("ticket_messages")
    .select("attachments")
    .eq("ticket_id", ticket.id);

  const paths: string[] = [];
  for (const msg of messages || []) {
    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments) {
        if (att && typeof att === "object" && "path" in att && typeof att.path === "string") {
          paths.push(att.path);
        }
      }
    }
  }

  if (paths.length > 0) {
    await removeAttachments(paths);
  }

  // Delete ticket (Postgres cascade deletes messages, logs, notifications)
  const { error: delError } = await supabase
    .from("tickets")
    .delete()
    .eq("id", ticket.id);

  if (delError) {
    console.error("[tickets] admin delete failed:", delError.message);
    throw new HttpError(500, "Could not delete ticket.");
  }

  return { success: true };
}

export async function deleteTicketByCustomer(
  user: SessionUser,
  ticketCode: string,
): Promise<{ success: boolean }> {
  const supabase = getSupabaseAdmin();
  const { data: ticket, error } = await supabase
    .from("tickets")
    .select("id, ticket_code, status, user_id")
    .eq("ticket_code", ticketCode.toUpperCase())
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !ticket) throw new HttpError(404, "Ticket not found.");

  if (ticket.status !== "Resolved" && ticket.status !== "Closed") {
    throw new HttpError(400, "Only resolved or closed tickets can be deleted.");
  }

  // Remove storage attachments
  const { data: messages } = await supabase
    .from("ticket_messages")
    .select("attachments")
    .eq("ticket_id", ticket.id);

  const paths: string[] = [];
  for (const msg of messages || []) {
    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments) {
        if (att && typeof att === "object" && "path" in att && typeof att.path === "string") {
          paths.push(att.path);
        }
      }
    }
  }

  if (paths.length > 0) {
    await removeAttachments(paths);
  }

  const { error: delError } = await supabase
    .from("tickets")
    .delete()
    .eq("id", ticket.id);

  if (delError) {
    console.error("[tickets] customer delete failed:", delError.message);
    throw new HttpError(500, "Could not delete ticket.");
  }

  return { success: true };
}

export async function getTicketAnalytics(): Promise<TicketAnalytics> {
  const supabase = getSupabaseAdmin();

  const { data: tickets, error } = await supabase
    .from("tickets")
    .select(
      "id, status, priority, category, department, assigned_to, assigned_to_name, created_at, first_responded_at, resolved_at",
    );

  if (error || !tickets) {
    return {
      total: 0,
      open: 0,
      inProgress: 0,
      waitingForCustomer: 0,
      waitingForSupport: 0,
      resolved: 0,
      closed: 0,
      unassigned: 0,
      urgent: 0,
      avgFirstResponseMinutes: null,
      avgResolutionHours: null,
      byCategory: {},
      byDepartment: {},
      byStatus: {},
      createdPerDay: [],
    };
  }

  let open = 0;
  let inProgress = 0;
  let waitingForCustomer = 0;
  let waitingForSupport = 0;
  let resolved = 0;
  let closed = 0;
  let unassigned = 0;
  let urgent = 0;

  const byCategory: Record<string, number> = {};
  const byDepartment: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  const dayMap: Record<string, number> = {};

  let totalResponseDiffMs = 0;
  let responseCount = 0;

  let totalResolutionDiffMs = 0;
  let resolutionCount = 0;

  for (const t of tickets) {
    // Status counts
    if (t.status === "Open") open++;
    else if (t.status === "In Progress") inProgress++;
    else if (t.status === "Waiting for Customer" || t.status === "Awaiting User") waitingForCustomer++;
    else if (t.status === "Waiting for Support") waitingForSupport++;
    else if (t.status === "Resolved") resolved++;
    else if (t.status === "Closed") closed++;

    // Unassigned
    if (!t.assigned_to) unassigned++;

    // Priority
    if (t.priority === "Urgent") urgent++;

    // Breakdowns
    byCategory[t.category] = (byCategory[t.category] || 0) + 1;
    byDepartment[t.department || "General Support"] =
      (byDepartment[t.department || "General Support"] || 0) + 1;
    byStatus[t.status] = (byStatus[t.status] || 0) + 1;

    // Day distribution (past 14 days)
    const day = t.created_at ? t.created_at.split("T")[0] : null;
    if (day) {
      dayMap[day] = (dayMap[day] || 0) + 1;
    }

    // Response time
    if (t.first_responded_at && t.created_at) {
      const diff = new Date(t.first_responded_at).getTime() - new Date(t.created_at).getTime();
      if (diff > 0) {
        totalResponseDiffMs += diff;
        responseCount++;
      }
    }

    // Resolution time
    if (t.resolved_at && t.created_at) {
      const diff = new Date(t.resolved_at).getTime() - new Date(t.created_at).getTime();
      if (diff > 0) {
        totalResolutionDiffMs += diff;
        resolutionCount++;
      }
    }
  }

  // Calculate staff workload from tickets
  const staffMap: Record<string, { name: string; activeTickets: number; totalAssigned: number }> = {};
  for (const t of tickets) {
    if (t.assigned_to_name) {
      const name = t.assigned_to_name;
      if (!staffMap[name]) {
        staffMap[name] = { name, activeTickets: 0, totalAssigned: 0 };
      }
      staffMap[name].totalAssigned++;
      if (t.status !== "Resolved" && t.status !== "Closed") {
        staffMap[name].activeTickets++;
      }
    }
  }

  const staffWorkload = Object.values(staffMap).sort((a, b) => b.activeTickets - a.activeTickets);

  const createdPerDay = Object.entries(dayMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, count]) => ({ date, count }));

  return {
    total: tickets.length,
    open,
    inProgress,
    waitingForCustomer,
    waitingForSupport,
    resolved,
    closed,
    unassigned,
    urgent,
    avgFirstResponseMinutes:
      responseCount > 0 ? Math.round(totalResponseDiffMs / responseCount / (60 * 1000)) : null,
    avgResolutionHours:
      resolutionCount > 0
        ? Math.round((totalResolutionDiffMs / resolutionCount / (60 * 60 * 1000)) * 10) / 10
        : null,
    byCategory,
    byDepartment,
    byStatus,
    createdPerDay,
    staffWorkload,
  };
}

const DEFAULT_STAFF_MEMBERS: StaffMember[] = [
  {
    id: "default-fury",
    user_id: "staff_fury",
    name: "Fury",
    email: "teamfury.store@gmail.com",
    department: "Management",
    role: "admin",
    is_active: true,
    created_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "default-mancy",
    user_id: "staff_mancy",
    name: "Mancy",
    email: "mancyjson@gmail.com",
    department: "Sales Team",
    role: "admin",
    is_active: true,
    created_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "default-akshit",
    user_id: "staff_akshit",
    name: "Akshit",
    email: "dznsfury@gmail.com",
    department: "Support Team",
    role: "admin",
    is_active: true,
    created_at: "2026-01-01T00:00:00.000Z",
  },
];

export async function getStaffMembers(): Promise<StaffMember[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("staff_members")
    .select("*")
    .eq("is_active", true)
    .order("name", { ascending: true });

  const dbStaff = error ? [] : ((data ?? []) as StaffMember[]);
  const seenEmails = new Set(dbStaff.map((s) => s.email.toLowerCase()));
  const merged = [...dbStaff];

  for (const member of DEFAULT_STAFF_MEMBERS) {
    if (!seenEmails.has(member.email.toLowerCase())) {
      merged.push(member);
    }
  }

  return merged;
}
