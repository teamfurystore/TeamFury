import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { AdminNotificationRow, UserNotificationRow } from "@/lib/types";

type AdminNotificationType = AdminNotificationRow["type"];
type UserNotificationType = UserNotificationRow["type"];

export async function createAdminNotification(input: {
  ticketId: string;
  type: AdminNotificationType;
  title: string;
  body?: string;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("admin_notifications").insert({
    ticket_id: input.ticketId,
    type: input.type,
    title: input.title,
    body: input.body?.slice(0, 500) ?? null,
    is_read: false,
  });
  if (error) console.error("[notifications] admin insert failed:", error.message);
}

export async function createUserNotification(input: {
  userId: string;
  ticketId: string;
  type: UserNotificationType;
  title: string;
  body?: string;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("user_notifications").insert({
    user_id: input.userId,
    ticket_id: input.ticketId,
    type: input.type,
    title: input.title,
    body: input.body?.slice(0, 500) ?? null,
    is_read: false,
  });
  if (error) console.error("[notifications] user insert failed:", error.message);
}

export async function getUserNotifications(
  userId: string,
  limit = 20,
): Promise<{ notifications: UserNotificationRow[]; unreadCount: number }> {
  const supabase = getSupabaseAdmin();

  const [{ data, error }, { count, error: countError }] = await Promise.all([
    supabase
      .from("user_notifications")
      .select("*, ticket:tickets(ticket_code)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase
      .from("user_notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_read", false),
  ]);

  if (error) throw new Error(`Could not load notifications: ${error.message}`);
  if (countError) throw new Error(`Could not count notifications: ${countError.message}`);

  return {
    notifications: (data ?? []) as unknown as UserNotificationRow[],
    unreadCount: count ?? 0,
  };
}

export async function getAdminNotifications(
  limit = 25,
): Promise<{ notifications: AdminNotificationRow[]; unreadCount: number }> {
  const supabase = getSupabaseAdmin();

  const [{ data, error }, { count, error: countError }] = await Promise.all([
    supabase
      .from("admin_notifications")
      .select("*, ticket:tickets(ticket_code)")
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase
      .from("admin_notifications")
      .select("id", { count: "exact", head: true })
      .eq("is_read", false),
  ]);

  if (error) throw new Error(`Could not load notifications: ${error.message}`);
  if (countError) throw new Error(`Could not count notifications: ${countError.message}`);

  return {
    notifications: (data ?? []) as unknown as AdminNotificationRow[],
    unreadCount: count ?? 0,
  };
}

export async function markUserNotificationRead(userId: string, id: string) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("user_notifications")
    .update({ is_read: true })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw new Error(`Could not update notification: ${error.message}`);
}

export async function markAllUserNotificationsRead(userId: string) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("user_notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("is_read", false);
  if (error) throw new Error(`Could not update notifications: ${error.message}`);
}

export async function markAdminNotificationRead(id: string) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("admin_notifications")
    .update({ is_read: true })
    .eq("id", id);
  if (error) throw new Error(`Could not update notification: ${error.message}`);
}

export async function markAllAdminNotificationsRead() {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("admin_notifications")
    .update({ is_read: true })
    .eq("is_read", false);
  if (error) throw new Error(`Could not update notifications: ${error.message}`);
}
