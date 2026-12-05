import "server-only";

import { cookies } from "next/headers";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

import { HttpError } from "@/lib/http";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
}

export function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Checks if the caller has a valid Supabase admin session (cookie from /admin login).
 */
async function getSupabaseAdminSession(): Promise<{ id: string; email: string; name: string } | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("sb-access-token")?.value;
    if (!token) return null;

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return null;

    const supabase = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { data: userData, error } = await supabase.auth.getUser(token);
    if (error || !userData.user) return null;

    const email = userData.user.email?.toLowerCase() || "";
    const adminEmails = getAdminEmails();

    let isAuthorized = adminEmails.includes(email);
    if (!isAuthorized) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userData.user.id)
        .maybeSingle();
      isAuthorized = profile?.role === "admin";
    }

    if (!isAuthorized) return null;

    return {
      id: userData.user.id,
      email: userData.user.email || "admin@teamfury.store",
      name:
        userData.user.user_metadata?.full_name ||
        userData.user.email?.split("@")[0] ||
        "Shop Admin",
    };
  } catch {
    return null;
  }
}

/**
 * Returns the signed-in user.
 * Admin status is true if:
 *  1. Clerk user email is listed in ADMIN_EMAILS, OR
 *  2. User is authenticated via the Supabase /admin password session, OR
 *  3. In development mode with no ADMIN_EMAILS configured.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const adminEmails = getAdminEmails();

  // 1. Check Clerk session
  const { userId } = await auth();
  if (userId) {
    const user = await currentUser();
    if (user) {
      const primaryEmail =
        user.emailAddresses.find((email) => email.id === user.primaryEmailAddressId) ??
        user.emailAddresses[0];

      const email = primaryEmail?.emailAddress ?? "";
      const name =
        user.username?.trim() ||
        [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
        (email ? email.split("@")[0] : "Player");

      let isAdmin =
        Boolean(email) &&
        (adminEmails.length > 0
          ? adminEmails.includes(email.toLowerCase())
          : process.env.NODE_ENV === "development");

      // Also check if they have a valid Supabase admin cookie
      if (!isAdmin) {
        const sbAdmin = await getSupabaseAdminSession();
        if (sbAdmin) {
          isAdmin = true;
        }
      }

      return { id: userId, email, name, isAdmin };
    }
  }

  // 2. If no Clerk session, check Supabase /admin session
  const sbAdmin = await getSupabaseAdminSession();
  if (sbAdmin) {
    return {
      id: sbAdmin.id,
      email: sbAdmin.email,
      name: sbAdmin.name,
      isAdmin: true,
    };
  }

  return null;
}

/** API routes: signed-in user or a 401 HttpError. */
export async function requireApiUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "You must be signed in.");
  return user;
}

/** API routes: verified admin or a 401/403 HttpError. */
export async function requireApiAdmin(): Promise<SessionUser> {
  const user = await requireApiUser();
  if (!user.isAdmin) throw new HttpError(403, "Admin access required.");
  return user;
}

/** Pages: require a signed-in user, otherwise redirect to /login. */
export async function requirePageUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/** Pages: require an admin. Non-admins are redirected to /admin to sign in with admin credentials. */
export async function requirePageAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/admin");
  if (!user.isAdmin) redirect("/admin");
  return user;
}
