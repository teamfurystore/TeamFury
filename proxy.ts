import { NextRequest, NextResponse } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { createClient } from "@supabase/supabase-js";

const isAdminRoute = createRouteMatcher([
  "/admin/dashboard(.*)",
  "/admin/tickets(.*)",
  "/admin/orders(.*)",
]);

const isProtectedSupportRoute = createRouteMatcher([
  "/support/new(.*)",
  "/support/tickets(.*)",
]);

const isClerkConfigured = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.startsWith("pk_")
);

async function handleAdminAuth(req: NextRequest, clerkAuth?: () => Promise<any>) {
  // 1. Check Supabase admin cookie from /admin login
  const token = req.cookies.get("sb-access-token")?.value;
  if (token) {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co",
      process.env.SUPABASE_SECRET_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "placeholder-anon-key",
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );

    const { data: userData } = await supabase.auth.getUser();
    if (userData?.user) {
      const email = userData.user.email?.toLowerCase();
      const adminEmails = (process.env.ADMIN_EMAILS ?? "")
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);

      if (email && adminEmails.includes(email)) {
        return NextResponse.next();
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userData.user.id)
        .maybeSingle();

      if (profile?.role === "admin") {
        return NextResponse.next();
      }
    }
  }

  // 2. Check Clerk Auth if signed in as Clerk admin
  if (clerkAuth) {
    try {
      const authObj = await clerkAuth();
      if (authObj?.userId) {
        return NextResponse.next();
      }
    } catch {
      // ignore
    }
  }

  return NextResponse.redirect(new URL("/admin", req.url));
}

const clerkHandler = clerkMiddleware(async (auth, req) => {
  if (isAdminRoute(req)) {
    return handleAdminAuth(req as unknown as NextRequest, auth);
  }
  if (isProtectedSupportRoute(req)) {
    await auth.protect();
  }
  return NextResponse.next();
});

async function fallbackProxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/admin/dashboard") || pathname.startsWith("/admin/tickets") || pathname.startsWith("/admin/orders")) {
    return handleAdminAuth(req);
  }
  return NextResponse.next();
}

export const proxy = isClerkConfigured ? clerkHandler : fallbackProxy;
export default proxy;

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
