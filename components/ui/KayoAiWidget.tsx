"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Send, Sparkles, Trash2, X, ExternalLink, Maximize2, Minimize2 } from "lucide-react";
import type { KayoRecommendedProduct } from "@/app/api/kayo-ai/route";

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  products?: KayoRecommendedProduct[];
  links?: { label: string; href: string }[];
  quickReplies?: string[];
}

const INITIAL_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "Greetings! 👋 I'm KAYO AI. I'm here to help you find the perfect Valorant account, check VP pricing, or answer any questions about our policies. What are you looking for today?",
  quickReplies: [
    "Best accounts under ₹2,000",
    "Accounts with knives",
    "Check VP prices",
    "How fast is delivery?",
  ],
};

function renderFormattedText(text: string) {
  // Lightweight inline bold (**...**) & newline renderer without unsafe HTML
  return text.split("\n").map((line, lineIdx) => (
    <span key={lineIdx} className="block">
      {line.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={idx} className="font-semibold text-white">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={idx}>{part}</span>
        ),
      )}
      {line === "" && <br />}
    </span>
  ));
}

export default function KayoAiWidget() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // Guided "Find My Dream Account" mini-wizard state
  const [finderStep, setFinderStep] = useState<"idle" | "budget" | "rank">("idle");
  const [finderBudget, setFinderBudget] = useState<string>("");

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pathname?.startsWith("/admin")) return;
    const t1 = setTimeout(() => setVisible(true), 1200);
    const t2 = setTimeout(() => {
      if (!dismissed && !open) setTooltipOpen(true);
    }, 3500);
    const t3 = setTimeout(() => setTooltipOpen(false), 9000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [dismissed, open, pathname]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  if (pathname?.startsWith("/admin")) return null;

  async function sendQuery(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    // Handle guided Dream Account Finder steps
    if (finderStep === "budget") {
      setFinderBudget(trimmed);
      setFinderStep("rank");
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: `Locked in budget: **${trimmed}**. What **rank or preference** are you aiming for?`,
          quickReplies: ["Any Rank", "Diamond / Ascendant", "Immortal", "Must have Knife", "India Region"],
        },
      ]);
      return;
    }

    if (finderStep === "rank") {
      setFinderStep("idle");
      const combined = `${finderBudget} ${trimmed === "Any Rank" ? "" : trimmed}`.trim();
      await fetchKayoReply(combined);
      return;
    }

    await fetchKayoReply(trimmed);
  }

  async function fetchKayoReply(query: string) {
    setLoading(true);
    try {
      const history = messages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const res = await fetch("/api/kayo-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: query, history }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply || "Here's what I found for you:",
          products: data.products,
          links: data.links,
          quickReplies: data.quickReplies,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: "Connection interrupted. Please try again or browse our shop directly.",
          links: [{ label: "Browse Shop", href: "/shop" }],
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function startDreamFinder() {
    if (loading) return;
    setFinderStep("budget");
    setFinderBudget("");
    setMessages((prev) => [
      ...prev,
      {
        id: `u-finder-${Date.now()}`,
        role: "user",
        text: "Find My Dream Account",
      },
      {
        id: `a-finder-${Date.now()}`,
        role: "assistant",
        text: "Initializing Dream Account Finder. What's your **maximum budget**?",
        quickReplies: ["Under ₹1,500", "Under ₹3,000", "Under ₹6,000", "Under ₹15,000", "No limit"],
      },
    ]);
  }

  function handleClear() {
    setFinderStep("idle");
    setFinderBudget("");
    setMessages([INITIAL_MESSAGE]);
  }

  return (
    <div
      className={`fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3 transition-all duration-500 ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10 pointer-events-none"
      }`}
    >
      {/* Chat Window */}
      {open && (
        <div
          className={`bg-[#0e0e11]/95 backdrop-blur-xl border border-white/15 rounded-2xl shadow-2xl shadow-black/85 flex flex-col overflow-hidden animate-scale-in transition-all duration-200 ${
            expanded
              ? "w-[calc(100vw-2rem)] sm:w-[560px] md:w-[620px] h-[660px] md:h-[700px] max-h-[88vh]"
              : "w-[calc(100vw-2rem)] sm:w-[430px] md:w-[460px] h-[580px] md:h-[640px] max-h-[85vh]"
          }`}
        >
          {/* Header */}
          <div className="px-5 py-4 bg-gradient-to-r from-[#1c0d11] via-[#141016] to-[#0e0e11] border-b border-red-500/40 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3.5">
              <div className="relative w-11 h-11 rounded-full bg-black/60 border border-red-500/45 overflow-hidden shrink-0">
                <img
                  src="/kayo-avatar.png"
                  alt="KAYO AI"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-[#131014]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-base tracking-wide text-white">KAYO</span>
                  <span className="font-extrabold text-base tracking-wide text-red-500">AI</span>
                </div>
                <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-white/50">
                  YOUR VALORANT ASSISTANT
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-label={expanded ? "Compact chat size" : "Expand chat size"}
                title={expanded ? "Compact size" : "Expand size"}
                className="hidden sm:flex w-8 h-8 rounded-lg items-center justify-center text-white/45 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear chat"
                title="Clear chat"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white/45 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Trash2 size={15} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close KAYO AI"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white/45 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Dream Account Quick Pill */}
          <div className="px-5 pt-3.5 pb-2.5 border-b border-white/5 bg-[#0e0e11] shrink-0">
            <button
              type="button"
              onClick={startDreamFinder}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs md:text-[13px] font-semibold text-red-300 bg-red-500/12 hover:bg-red-500/20 border border-red-500/35 transition-colors cursor-pointer"
            >
              <Sparkles size={14} className="text-red-400" />
              <span>Find My Dream Account ✨</span>
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-5 py-4 space-y-4 scrollbar-thin"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-[13px] md:text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-red-600/90 text-white rounded-br-sm"
                      : "bg-white/[0.06] border border-white/10 text-white/90 rounded-bl-sm"
                  }`}
                >
                  {renderFormattedText(msg.text)}
                </div>

                {/* Recommended Account Cards */}
                {msg.products && msg.products.length > 0 && (
                  <div className="mt-2.5 w-full space-y-2.5">
                    {msg.products.map((p) => {
                      const effectivePrice = p.discounted_price > 0 ? p.discounted_price : p.price;
                      return (
                        <Link
                          key={p.id}
                          href={`/shop/${p.slug}`}
                          onClick={() => setOpen(false)}
                          className="flex items-center gap-3.5 p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-red-500/45 transition-all group"
                        >
                          {p.image && (
                            <img
                              src={p.image}
                              alt={p.title}
                              className="w-14 h-14 rounded-lg object-cover shrink-0 bg-black/40"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-semibold text-white truncate group-hover:text-red-400 transition-colors">
                              {p.title}
                            </p>
                            <p className="text-xs text-white/55 mt-0.5">
                              {p.current_rank || "Unranked"} · {p.skins} Skins
                              {p.knives > 0 ? ` · ${p.knives} Knives` : ""}
                            </p>
                            <p className="text-[13px] font-bold text-red-400 mt-0.5">
                              ₹{effectivePrice.toLocaleString("en-IN")}
                            </p>
                          </div>
                          <ExternalLink size={14} className="text-white/35 group-hover:text-red-400 shrink-0" />
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* Action Links */}
                {msg.links && msg.links.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {msg.links.map((link) =>
                      link.href.startsWith("http") ? (
                        <a
                          key={link.href}
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-full bg-red-600/20 hover:bg-red-600/35 text-red-300 border border-red-500/30 transition-colors"
                        >
                          {link.label}
                          <ExternalLink size={11} />
                        </a>
                      ) : (
                        <Link
                          key={link.href}
                          href={link.href}
                          onClick={() => setOpen(false)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-full bg-red-600/20 hover:bg-red-600/35 text-red-300 border border-red-500/30 transition-colors"
                        >
                          {link.label}
                        </Link>
                      ),
                    )}
                  </div>
                )}

                {/* Quick Reply Chips */}
                {msg.quickReplies && msg.quickReplies.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {msg.quickReplies.map((qr) => (
                      <button
                        key={qr}
                        type="button"
                        onClick={() => sendQuery(qr)}
                        className="text-xs px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/12 text-white/75 hover:text-white border border-white/10 transition-colors cursor-pointer"
                      >
                        {qr}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-start">
                <div className="bg-white/[0.06] border border-white/10 rounded-2xl rounded-bl-sm px-4 py-3 text-xs text-white/50 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-400 animate-bounce" />
                  <span className="w-2 h-2 rounded-full bg-red-400 animate-bounce [animation-delay:0.15s]" />
                  <span className="w-2 h-2 rounded-full bg-red-400 animate-bounce [animation-delay:0.3s]" />
                </div>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery(input);
            }}
            className="p-3.5 border-t border-white/10 bg-[#0b0b0e] shrink-0"
          >
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={startDreamFinder}
                title="Find My Dream Account"
                aria-label="Find My Dream Account"
                className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white/60 hover:text-red-400 transition-colors shrink-0 cursor-pointer"
              >
                <Sparkles size={16} />
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about accounts, prices..."
                className="flex-1 bg-white/[0.04] border border-red-500/35 focus:border-red-500 rounded-xl px-4 py-2.5 text-[13px] md:text-sm text-white placeholder-white/35 focus:outline-none transition-colors"
              />

              <button
                type="submit"
                disabled={!input.trim() || loading}
                aria-label="Send message"
                className="w-10 h-10 rounded-xl bg-red-600/85 hover:bg-red-600 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
              >
                <Send size={15} />
              </button>
            </div>
            <p className="text-center text-[10px] font-semibold tracking-[0.22em] uppercase text-white/30 mt-2">
              — POWERED BY KAYO AI —
            </p>
          </form>
        </div>
      )}

      {/* Tooltip bubble */}
      {!open && tooltipOpen && (
        <div className="relative bg-[#16161a] border border-white/12 rounded-2xl px-4 py-3 max-w-56 shadow-xl animate-scale-in">
          <button
            type="button"
            onClick={() => {
              setTooltipOpen(false);
              setDismissed(true);
            }}
            aria-label="Dismiss KAYO AI prompt"
            className="absolute -top-2 -right-2 w-5 h-5 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={10} aria-hidden="true" />
          </button>
          <p className="text-xs text-white/80 leading-relaxed">
            <span className="font-bold text-white">Need help choosing?</span>
            <br />
            Ask <span className="text-red-400 font-semibold">KAYO AI</span> — instant account recommendations!
          </p>
          <div className="absolute -bottom-1.5 right-6 w-3 h-3 bg-[#16161a] border-r border-b border-white/12 rotate-45" />
        </div>
      )}

      {/* Floating Launcher Avatar Button */}
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setTooltipOpen(false);
          setDismissed(true);
        }}
        aria-label={open ? "Close KAYO AI assistant" : "Open KAYO AI assistant"}
        className="group relative w-14 h-14 md:w-16 md:h-16 rounded-full bg-[#111115] border-2 border-red-500/65 hover:border-red-400 shadow-lg shadow-red-600/30 hover:shadow-red-500/50 transition-all hover:scale-105 active:scale-95 overflow-visible cursor-pointer"
      >
        <div className="w-full h-full rounded-full overflow-hidden">
          <img
            src="/kayo-avatar.png"
            alt="KAYO AI"
            className="w-full h-full object-cover"
          />
        </div>
        <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-400 ring-2 ring-[#0d0d0d]" />
      </button>
    </div>
  );
}
