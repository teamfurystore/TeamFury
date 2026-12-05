import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireApiUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const anon = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "placeholder-anon-key",
);

// ── POST — Clerk authenticated users only ────────────────────────────────────

export async function POST(req: Request) {
  try {
    const user = await requireApiUser();
    const body = await req.json();
    const rating = Number(body.rating);
    const rank = typeof body.rank === "string" ? body.rank.trim().slice(0, 60) : "";
    const review = typeof body.review === "string" ? body.review.trim() : "";

    if (!review || !Number.isFinite(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Please provide a star rating (1–5) and your review." },
        { status: 400 },
      );
    }

    const displayName = user.name || user.email?.split("@")[0] || "Verified Player";
    const avatar =
      displayName
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || "TF";

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("reviews")
      .insert([
        {
          name: displayName,
          avatar,
          rating: Math.round(rating),
          rank,
          review,
          platform: "Website",
          verified: true,
          active: true,
          date: new Date().toISOString(),
        },
      ])
      .select("id, name, avatar, rating, rank, date, review, verified, platform")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

// ── GET — public, returns ONLY active=true reviews ────────────────────────────

export async function GET() {
  const { data, error } = await anon
    .from("reviews")
    .select("id, name, avatar, rating, rank, date, review, verified, platform")
    .eq("active", true)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
