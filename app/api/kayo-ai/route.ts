import { NextResponse } from "next/server";
import { supabase } from "@/utils/supabaseClient";
import { VP_PACKAGES } from "@/utils/vpStore";
import { SITE_CONFIG } from "@/utils/config";

export const dynamic = "force-dynamic";

interface ProductRow {
  id: string;
  slug: string;
  title: string;
  image: string | null;
  price: number;
  discounted_price: number;
  current_rank: string | null;
  peak_rank: string | null;
  skins: number;
  knives: number;
  region: string | null;
  verified: boolean;
  instant_delivery: boolean;
  description: string | null;
}

interface ProductItemRow {
  parent_product_id: string;
  display_name: string;
}

interface ChatHistoryItem {
  role: "user" | "assistant";
  text: string;
}

export interface KayoRecommendedProduct {
  id: string;
  slug: string;
  title: string;
  image: string | null;
  price: number;
  discounted_price: number;
  current_rank: string | null;
  skins: number;
  knives: number;
  region: string | null;
}

const RANK_KEYWORDS = [
  "radiant",
  "immortal",
  "ascendant",
  "diamond",
  "platinum",
  "plat",
  "gold",
  "silver",
  "bronze",
  "iron",
  "unranked",
];

function normalizeRank(raw: string): string {
  return raw === "plat" ? "platinum" : raw;
}

function extractMaxBudget(text: string): number | null {
  const clean = text.toLowerCase().replace(/,/g, "");
  const underMatch = clean.match(
    /(?:under|below|max|less than|upto|up to|within|budget(?:\s+is|\s+of)?|around)\s*₹?\s*(\d+(?:\.\d+)?)\s*(k)?/,
  );
  if (underMatch) {
    const val = parseFloat(underMatch[1]);
    return underMatch[2] ? val * 1000 : val;
  }
  const rupeeMatch = clean.match(/₹\s*(\d+(?:\.\d+)?)\s*(k)?|(\d+(?:\.\d+)?)\s*(k)\b/);
  if (rupeeMatch) {
    const num = parseFloat(rupeeMatch[1] || rupeeMatch[3]);
    const isK = Boolean(rupeeMatch[2] || rupeeMatch[4]);
    return isK ? num * 1000 : num;
  }
  return null;
}

async function fetchActiveInventory(): Promise<{
  products: ProductRow[];
  skinsByProduct: Record<string, string[]>;
}> {
  const [productsRes, itemsRes] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, slug, title, image, price, discounted_price, current_rank, peak_rank, skins, knives, region, verified, instant_delivery, description",
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
    supabase.from("product_items").select("parent_product_id, display_name"),
  ]);

  const products = (productsRes.data ?? []) as ProductRow[];
  const skinsByProduct: Record<string, string[]> = {};

  for (const item of (itemsRes.data ?? []) as ProductItemRow[]) {
    if (!skinsByProduct[item.parent_product_id]) {
      skinsByProduct[item.parent_product_id] = [];
    }
    skinsByProduct[item.parent_product_id].push(item.display_name.toLowerCase());
  }

  return { products, skinsByProduct };
}

function toCard(p: ProductRow): KayoRecommendedProduct {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    image: p.image,
    price: p.price,
    discounted_price: p.discounted_price,
    current_rank: p.current_rank,
    skins: p.skins,
    knives: p.knives,
    region: p.region,
  };
}

function buildSystemPrompt(
  totalStock: number,
  matchedProducts: KayoRecommendedProduct[],
  exactMatch: boolean,
): string {
  const vpSummary = VP_PACKAGES.map(
    (p) => `${p.vp} VP (${p.label}): ₹${p.price}`,
  ).join(" | ");

  const inventoryContext =
    matchedProducts.length > 0
      ? matchedProducts
          .map((p, idx) => {
            const price = p.discounted_price > 0 ? p.discounted_price : p.price;
            return `${idx + 1}. "${p.title}" | Rank: ${p.current_rank || "Unranked"} | Skins: ${p.skins} | Knives: ${p.knives} | Region: ${p.region || "N/A"} | Price: ₹${price} | Slug: /shop/${p.slug}`;
          })
          .join("\n")
      : "No matching accounts found.";

  return [
    "You are KAYO AI, the tactical Valorant assistant for TEAM FURY (https://www.teamfury.store).",
    "Tone: crisp, friendly, helpful, slightly tactical like KAY/O from Valorant, concise (2-5 short sentences max unless listing items).",
    "Scope & Rules:",
    "- You MUST answer ALL questions regarding:",
    "  1. teamfury.store (accounts in stock, pricing, VP top-ups, instant delivery, refunds, safety, orders, support tickets).",
    "  2. Valorant skins, knives, bundles, and collections (skin tiers, variants, finishers, animations, VP costs, comparisons).",
    "  3. Valorant-related information (agents, abilities, maps, ranks/MMR, servers/regions, Battle Pass, game mechanics, tips).",
    "- If a user asks something completely unrelated to teamfury.store or Valorant (such as coding, politics, homework, or unrelated topics), politely decline and redirect them back to Team Fury or Valorant.",
    "- NEVER invent teamfury.store account listings, stock counts, or INR prices that are not in the LIVE MATCHED INVENTORY or VP STORE below.",
    "- If matched accounts are shown below and the user is shopping for an account, mention them briefly (clickable cards render right below your message automatically, so don't dump raw URLs).",
    "- Store policies: Delivery is instant (within 5 minutes of confirmed payment). All accounts are verified and legitimately acquired. Refunds/disputes are handled case-by-case via Support Tickets (/support/new) or WhatsApp.",
    `- VP Store packages (Philippines ID · Instant delivery): ${vpSummary}.`,
    `- Total active accounts in stock right now: ${totalStock}.`,
    `- Match status: ${exactMatch ? "Exact/strong match from live inventory" : "Closest available fallback options"}:`,
    inventoryContext,
  ].join("\n");
}

async function generateLlmReply(
  systemPrompt: string,
  userMessage: string,
  history: ChatHistoryItem[],
): Promise<string | null> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  const recentHistory = history.slice(-6);

  // 1. Google Gemini (gemini-2.5-flash)
  if (geminiKey) {
    try {
      const contents = [
        ...recentHistory.map((h) => ({
          role: h.role === "assistant" ? "model" : "user",
          parts: [{ text: h.text }],
        })),
        { role: "user", parts: [{ text: userMessage }] },
      ];

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.5, maxOutputTokens: 280 },
          }),
          signal: AbortSignal.timeout(8000),
        },
      );

      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return text;
      }
    } catch (err) {
      console.warn("[kayo-ai] Gemini fallback:", err);
    }
  }

  // 2. Groq or OpenAI (OpenAI-compatible chat completions)
  const compatKey = groqKey || openaiKey;
  if (compatKey) {
    const endpoint = groqKey
      ? "https://api.groq.com/openai/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions";
    const model = groqKey
      ? process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b"
      : "gpt-4o-mini";

    try {
      const payload: Record<string, unknown> = {
        model,
        temperature: 0.5,
        max_tokens: groqKey ? 600 : 280,
        messages: [
          { role: "system", content: systemPrompt },
          ...recentHistory.map((h) => ({ role: h.role, content: h.text })),
          { role: "user", content: userMessage },
        ],
      };
      if (groqKey && model.includes("gpt-oss")) {
        payload.reasoning_effort = "low";
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${compatKey}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text) return text;
      }
    } catch (err) {
      console.warn("[kayo-ai] OpenAI/Groq fallback:", err);
    }
  }

  return null;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      message?: string;
      history?: ChatHistoryItem[];
    };
    const rawMessage = (body.message ?? "").trim();
    const history = Array.isArray(body.history) ? body.history : [];

    if (!rawMessage) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const q = rawMessage.toLowerCase();

    // Always fetch live inventory so LLM and rule-based engine stay 100% grounded
    const { products, skinsByProduct } = await fetchActiveInventory();

    // 1. VP / Battle Pass pricing queries
    if (
      /\b(vp|valorant points?|battle\s*pass|top\s*up|topup)\b/.test(q) &&
      !/\baccount\b/.test(q)
    ) {
      const lines = VP_PACKAGES.map(
        (p) =>
          `• **${p.vp.toLocaleString()} VP** (${p.label}) — **₹${p.price.toLocaleString("en-IN")}**${p.badge ? ` [${p.badge}]` : ""}`,
      ).join("\n");

      const ruleReply = `Here are our current Valorant Points packages (Philippines ID · Instant delivery):\n\n${lines}\n\nYou can add packages directly to your cart on our VP Store.`;
      const llmReply = await generateLlmReply(
        buildSystemPrompt(products.length, [], true),
        rawMessage,
        history,
      );

      return NextResponse.json({
        reply: llmReply || ruleReply,
        links: [{ label: "Open VP Store", href: "/vp" }],
        quickReplies: ["Find an account under ₹3,000", "How fast is delivery?", "Contact human support"],
      });
    }

    // 2. Policy / Support queries
    if (/\b(refund|return|money\s*back|dispute)\b/.test(q)) {
      const ruleReply =
        "We handle all refunds and disputes on a case-by-case basis—if anything is wrong with your order, our team will make it right. You can open a support ticket anytime and a specialist will review it promptly.";
      const llmReply = await generateLlmReply(
        buildSystemPrompt(products.length, [], true),
        rawMessage,
        history,
      );

      return NextResponse.json({
        reply: llmReply || ruleReply,
        links: [
          { label: "Refund Policy", href: "/refund" },
          { label: "Open Support Ticket", href: "/support/new" },
        ],
        quickReplies: ["Browse accounts", "Check VP prices", "Chat on WhatsApp"],
      });
    }

    if (/\b(delivery|fast|instant|how long|wait|time)\b/.test(q)) {
      const ruleReply =
        "Delivery is instant — within **5 minutes** of confirmed payment! All accounts are verified and manually checked before listing.";
      const llmReply = await generateLlmReply(
        buildSystemPrompt(products.length, [], true),
        rawMessage,
        history,
      );

      return NextResponse.json({
        reply: llmReply || ruleReply,
        links: [{ label: "Browse Shop", href: "/shop" }],
        quickReplies: ["Find My Dream Account", "Check VP prices", "Are accounts safe?"],
      });
    }

    if (/\b(safe|legit|ban|ban\s*risk|scam|verified|trusted)\b/.test(q)) {
      const ruleReply =
        "Every Team Fury account is verified, legitimately acquired, and manually checked before listing. We also provide 24/7 post-sale support through our Support Portal and Discord/WhatsApp.";
      const llmReply = await generateLlmReply(
        buildSystemPrompt(products.length, [], true),
        rawMessage,
        history,
      );

      return NextResponse.json({
        reply: llmReply || ruleReply,
        links: [
          { label: "Read Customer Reviews", href: "/review" },
          { label: "Support Portal", href: "/support" },
        ],
        quickReplies: ["Show accounts under ₹5,000", "Browse all accounts"],
      });
    }

    if (
      /\b(support|ticket|help|human|agent|whatsapp|discord|contact)\b/.test(q) &&
      !/\baccount|skin|rank|knife|vandal|phantom|budget|under\b/.test(q)
    ) {
      const ruleReply =
        "Need to speak with a specialist or track an order? You can open a private support ticket right here on the site, or message our team directly on WhatsApp.";
      const llmReply = await generateLlmReply(
        buildSystemPrompt(products.length, [], true),
        rawMessage,
        history,
      );

      return NextResponse.json({
        reply: llmReply || ruleReply,
        links: [
          { label: "Open Support Ticket", href: "/support/new" },
          { label: "Chat on WhatsApp", href: SITE_CONFIG.whatsappUrl },
        ],
        quickReplies: ["Find My Dream Account", "Check VP prices"],
      });
    }

    // 3. Greeting without specific query
    if (/^(hi|hello|hey|yo|sup|greetings|kayo|start)[\s!?.]*$/.test(q)) {
      const ruleReply =
        "Systems online. I'm **KAYO AI**, your Team Fury tactical assistant! Tell me your **budget** (e.g. *under ₹3,000*), **rank** (e.g. *Ascendant*), or **favorite skin/knife**, and I'll scan our live inventory for you.";
      const llmReply = await generateLlmReply(
        buildSystemPrompt(products.length, products.slice(0, 3).map(toCard), true),
        rawMessage,
        history,
      );

      return NextResponse.json({
        reply: llmReply || ruleReply,
        quickReplies: [
          "Best accounts under ₹2,000",
          "Accounts with knives",
          "Immortal / Ascendant accounts",
          "Check VP prices",
        ],
      });
    }

    // 4. Live inventory search & recommendation
    if (products.length === 0) {
      return NextResponse.json({
        reply:
          "I checked our vault, and there are currently no active accounts listed—or stock is being refreshed. Check back shortly or reach out on WhatsApp for custom requests!",
        links: [
          { label: "Open Shop", href: "/shop" },
          { label: "Chat on WhatsApp", href: SITE_CONFIG.whatsappUrl },
        ],
      });
    }

    const maxBudget = extractMaxBudget(q);
    const matchedRankRaw = RANK_KEYWORDS.find((r) => new RegExp(`\\b${r}\\b`, "i").test(q));
    const matchedRank = matchedRankRaw ? normalizeRank(matchedRankRaw) : null;
    const wantsCheap = /\b(cheap|cheapest|lowest|budget|affordable|starter)\b/.test(q);
    const wantsKnife = /\b(knife|knives|karambit|butterfly|blade|fan|katana)\b/.test(q);
    const wantsIndia = /\b(india|indian|ind)\b/.test(q);
    const wantsPH = /\b(philippines|ph)\b/.test(q);

    const stopWords = new Set([
      "i", "want", "need", "looking", "for", "find", "me", "a", "an", "the", "with", "under", "below",
      "above", "around", "budget", "account", "accounts", "valorant", "skin", "skins", "price", "prices",
      "cheap", "cheapest", "best", "good", "show", "give", "any", "please", "pls", "have", "has", "max",
      "rs", "inr", "rupees", "k", "or", "and", "in", "of", "to", "my", "dream", "india", "philippines",
      "what", "which", "can", "you", "recommend", "suggest", "tell", "about", "is", "are", "do",
      ...RANK_KEYWORDS,
    ]);

    const tokens = q
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !/^\d+$/.test(t) && !stopWords.has(t));

    const explicitAccountIntent = Boolean(
      maxBudget !== null ||
        matchedRank ||
        wantsCheap ||
        wantsKnife ||
        wantsIndia ||
        wantsPH ||
        /\b(account|accounts|buy|shop|store|stock|inventory)\b/.test(q),
    );

    const scored = products.map((p) => {
      const effectivePrice = p.discounted_price > 0 ? p.discounted_price : p.price;
      let score = 0;
      let matchesCriteria = true;

      if (maxBudget !== null) {
        if (effectivePrice <= maxBudget) score += 30;
        else matchesCriteria = false;
      }

      if (matchedRank) {
        const cur = (p.current_rank ?? "").toLowerCase();
        const peak = (p.peak_rank ?? "").toLowerCase();
        if (cur.includes(matchedRank) || peak.includes(matchedRank)) score += 35;
        else matchesCriteria = false;
      }

      if (wantsKnife) {
        if ((p.knives ?? 0) > 0) score += 20;
        else matchesCriteria = false;
      }

      if (wantsIndia) {
        if ((p.region ?? "").toLowerCase().includes("india")) score += 15;
        else matchesCriteria = false;
      } else if (wantsPH) {
        if ((p.region ?? "").toLowerCase().includes("philippines")) score += 15;
        else matchesCriteria = false;
      }

      const titleDesc = `${p.title} ${p.description ?? ""}`.toLowerCase();
      const itemSkins = skinsByProduct[p.id] ?? [];

      let tokenHits = 0;
      for (const tok of tokens) {
        if (titleDesc.includes(tok) || itemSkins.some((s) => s.includes(tok))) {
          tokenHits++;
          score += 25;
        }
      }
      if (tokens.length > 0 && tokenHits === 0) {
        matchesCriteria = false;
      }

      score += Math.min(p.skins ?? 0, 50) * 0.1;

      return { product: p, effectivePrice, score, matchesCriteria };
    });

    let matches = scored
      .filter((x) => x.matchesCriteria)
      .sort((a, b) => (wantsCheap ? a.effectivePrice - b.effectivePrice : b.score - a.score));

    let exactMatch = true;
    if (matches.length === 0) {
      exactMatch = false;
      matches = scored.sort((a, b) =>
        maxBudget !== null
          ? Math.abs(a.effectivePrice - maxBudget) - Math.abs(b.effectivePrice - maxBudget)
          : b.score - a.score,
      );
    }

    const top = matches.slice(0, 3).map((m) => toCard(m.product));

    const ruleReply = exactMatch
      ? `Target acquired. I found **${matches.length}** matching account${matches.length === 1 ? "" : "s"} in our live inventory—here ${top.length === 1 ? "is the best match" : `are the top ${top.length}`}:`
      : `I didn't find an exact match for that filter, so here are the closest live accounts available right now (${products.length} total in stock):`;

    const llmReply = await generateLlmReply(
      buildSystemPrompt(products.length, top, exactMatch),
      rawMessage,
      history,
    );

    const showProducts = explicitAccountIntent || (exactMatch && tokens.length > 0);

    return NextResponse.json({
      reply: llmReply || ruleReply,
      products: showProducts ? top : undefined,
      links: showProducts ? [{ label: "Browse All Accounts", href: "/shop" }] : undefined,
      quickReplies: ["Under ₹2,000", "Accounts with knives", "Check VP prices", "Open Support Ticket"],
    });
  } catch (err) {
    console.error("[kayo-ai] error:", err);
    return NextResponse.json(
      {
        reply: "Tactical comms hit a snag—please try again or browse our shop directly.",
        links: [{ label: "Browse Shop", href: "/shop" }],
      },
      { status: 200 },
    );
  }
}
