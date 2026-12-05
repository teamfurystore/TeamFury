import { NextRequest } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { handleApiError, privateJson } from "@/lib/http";
import { getEmailProviderStatus, testMailConnection } from "@/lib/mail";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiAdmin();
    const status = getEmailProviderStatus();

    const supabase = getSupabaseAdmin();
    const [{ count: totalOutbox }, { count: sentCount }, { count: pendingOrFailed }] =
      await Promise.all([
        supabase.from("email_outbox").select("id", { count: "exact", head: true }),
        supabase
          .from("email_outbox")
          .select("id", { count: "exact", head: true })
          .eq("sent", true),
        supabase
          .from("email_outbox")
          .select("id", { count: "exact", head: true })
          .eq("sent", false),
      ]);

    return privateJson({
      status,
      stats: {
        totalOutbox: totalOutbox ?? 0,
        sent: sentCount ?? 0,
        pendingOrFailed: pendingOrFailed ?? 0,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireApiAdmin();
    const body = await req.json().catch(() => ({}));
    const targetEmail = body.targetEmail || admin.email;

    if (!targetEmail) {
      return privateJson({ success: false, message: "Target email is required" }, 400);
    }

    const result = await testMailConnection(targetEmail);
    return privateJson(result);
  } catch (error) {
    return handleApiError(error);
  }
}
