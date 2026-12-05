import { createClient } from "@supabase/supabase-js";

// Server-side client for public data reads (shop pages, metadata, etc.)
// Uses Secret key if present, falling back to publishable/anon key.
export function serviceClient() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";

  const key =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "placeholder-key";

  return createClient(url, key);
}

// Alias used by server components (e.g. app/shop/[slug]/page.tsx)
export const createServerClient = serviceClient;
