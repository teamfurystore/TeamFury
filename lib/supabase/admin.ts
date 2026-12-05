import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const ATTACHMENTS_BUCKET = "ticket-attachments";
export const SIGNED_URL_TTL_SECONDS = 60 * 10;

let client: SupabaseClient | null = null;

/**
 * Server-only Supabase client using the service role key.
 *
 * Supabase is used as a database/storage backend only — never for auth.
 * Every table has RLS enabled with no policies, so this key must never reach
 * the browser. Never import this module from a Client Component.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (client) return client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing Supabase configuration. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY.",
    );
  }

  client = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { "X-Client-Info": "team-fury-support" },
    },
  });

  return client;
}
