"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  Gamepad2,
  HelpCircle,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";

import { CategoryIcon } from "@/components/support/CategoryIcon";
import {
  ALLOWED_IMAGE_TYPES,
  CATEGORIES,
  CATEGORY_DEFINITIONS,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  getSubcategoriesForCategory,
  type TicketCategory,
} from "@/lib/constants";
import { cn, formatFileSize } from "@/lib/utils";

interface SelectedImage {
  file: File;
  url: string;
}

interface ApiIssue {
  field: string;
  message: string;
}

interface ShopAccountOption {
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
}

type AccountSort = "recent" | "price-asc" | "price-desc" | "skins";

interface NewTicketWizardProps {
  initialCategory?: TicketCategory;
  initialSubcategory?: string;
  initialSubject?: string;
  initialDescription?: string;
  initialProductName?: string;
  initialProductSlug?: string;
  initialVpPackage?: string;
  initialRiotId?: string;
}

export function NewTicketWizard({
  initialCategory,
  initialSubcategory,
  initialSubject,
  initialDescription,
  initialProductName,
  initialProductSlug,
  initialVpPackage,
  initialRiotId,
}: NewTicketWizardProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<1 | 2>(initialCategory ? 2 : 1);
  const [category, setCategory] = useState<TicketCategory | null>(initialCategory ?? null);
  const [subcategory, setSubcategory] = useState(
    initialSubcategory ?? (initialCategory ? getSubcategoriesForCategory(initialCategory)[0] ?? "" : ""),
  );
  const [searchQuery, setSearchQuery] = useState("");

  // Common fields
  const [subject, setSubject] = useState(initialSubject ?? "");
  const [description, setDescription] = useState(initialDescription ?? "");

  // Dynamic fields
  const [orderId, setOrderId] = useState("");
  const [productName, setProductName] = useState(initialProductName ?? "");
  const [paymentReference, setPaymentReference] = useState("");
  const [riotId, setRiotId] = useState(initialRiotId ?? "");
  const [region, setRegion] = useState("");
  const [vpPackage, setVpPackage] = useState(initialVpPackage ?? "");
  const [tradeReference, setTradeReference] = useState("");
  const [accountReference, setAccountReference] = useState("");
  const [refundReason, setRefundReason] = useState("");

  // Attachments & State
  const [images, setImages] = useState<SelectedImage[]>([]);
  const imagesRef = useRef<SelectedImage[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Account Picker state for Account Purchase
  const [accounts, setAccounts] = useState<ShopAccountOption[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<ShopAccountOption | null>(null);
  const [accountPickerOpen, setAccountPickerOpen] = useState(
    !(initialProductSlug || initialProductName),
  );
  const [accountQuery, setAccountQuery] = useState("");
  const [accountSort, setAccountSort] = useState<AccountSort>("recent");

  useEffect(() => {
    if (!accountPickerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountPickerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [accountPickerOpen]);

  useEffect(() => {
    if (category !== "Account Purchase" || accounts.length > 0) return;
    let active = true;
    setAccountsLoading(true);
    fetch("/api/shop/products", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (!active || !json?.success || !Array.isArray(json.data)) return;
        const list = json.data as ShopAccountOption[];
        setAccounts(list);

        if (initialProductSlug || initialProductName) {
          const matched = list.find(
            (a) =>
              (initialProductSlug && a.slug.toLowerCase() === initialProductSlug.toLowerCase()) ||
              (initialProductName && a.title.toLowerCase() === initialProductName.toLowerCase()),
          );
          if (matched) {
            setSelectedAccount(matched);
            setAccountPickerOpen(false);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAccountsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, accounts.length, initialProductSlug, initialProductName]);

  function handleSelectAccount(acc: ShopAccountOption) {
    const effectivePrice = acc.discounted_price > 0 ? acc.discounted_price : acc.price;
    setSelectedAccount(acc);
    setAccountPickerOpen(false);
    setProductName(acc.title);
    setSubject(`Purchase Enquiry: ${acc.title} (${acc.slug})`);
    setDescription(
      `Hi Team Fury, I want to buy this Valorant account:\n• Title: ${acc.title}\n• Rank: ${acc.current_rank || "Unranked"}${acc.peak_rank ? ` (Peak: ${acc.peak_rank})` : ""}\n• Skins: ${acc.skins} | Knives: ${acc.knives}\n• Region: ${acc.region || "N/A"}\n• Price: ₹${effectivePrice.toLocaleString("en-IN")}\n• Slug: ${acc.slug}\n\nPlease confirm availability and share payment details.`,
    );
  }

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    return () => {
      imagesRef.current.forEach((image) => URL.revokeObjectURL(image.url));
    };
  }, []);

  function chooseCategory(next: TicketCategory) {
    setCategory(next);
    const subcats = getSubcategoriesForCategory(next);
    setSubcategory(subcats[0] ?? "");
    setFormError(null);
    setIssues([]);
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(event.target.files ?? []);
    setFileError(null);

    if (incoming.length === 0) return;

    const accepted: SelectedImage[] = [];

    for (const file of incoming) {
      if (images.length + accepted.length >= MAX_ATTACHMENTS) {
        setFileError(`You can attach up to ${MAX_ATTACHMENTS} images.`);
        break;
      }
      if (!ALLOWED_IMAGE_TYPES[file.type]) {
        setFileError("Only JPG, PNG, WEBP, and GIF images are allowed.");
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFileError(`"${file.name}" is larger than 5 MB.`);
        continue;
      }
      accepted.push({ file, url: URL.createObjectURL(file) });
    }

    setImages((current) => [...current, ...accepted]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeImage(index: number) {
    setImages((current) => {
      const target = current[index];
      if (target) URL.revokeObjectURL(target.url);
      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  function getIssue(field: string): string | undefined {
    return issues.find((issue) => issue.field === field)?.message;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!category || submitting) return;

    if (!subcategory.trim()) {
      setFormError("Please select a relevant subcategory.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setIssues([]);

    try {
      const body = new FormData();
      body.set("category", category);
      body.set("subcategory", subcategory.trim());
      body.set("subject", subject.trim());
      body.set("description", description.trim());

      // Pass dynamic fields
      if (orderId.trim()) body.set("orderId", orderId.trim());
      if (productName.trim()) body.set("productName", productName.trim());
      if (paymentReference.trim()) body.set("paymentReference", paymentReference.trim());
      if (riotId.trim()) body.set("riotId", riotId.trim());
      if (region.trim()) body.set("region", region.trim());
      if (vpPackage.trim()) body.set("vpPackage", vpPackage.trim());
      if (tradeReference.trim()) body.set("tradeReference", tradeReference.trim());
      if (accountReference.trim()) body.set("accountReference", accountReference.trim());
      if (refundReason.trim()) body.set("refundReason", refundReason.trim());

      images.forEach((image) => body.append("attachments", image.file));

      const response = await fetch("/api/tickets", { method: "POST", body });
      const payload = (await response.json().catch(() => null)) as
        | {
            error?: string;
            issues?: ApiIssue[];
            ticket?: { code: string };
          }
        | null;

      if (!response.ok || !payload?.ticket) {
        setFormError(payload?.error ?? "Could not create your ticket. Please review the highlighted fields.");
        setIssues(payload?.issues ?? []);
        setSubmitting(false);
        return;
      }

      router.push(`/support/tickets/${payload.ticket.code}`);
      router.refresh();
    } catch {
      setFormError("Network error. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  const filteredCategories = CATEGORIES.filter(
    (c) =>
      c.value.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const availableSubcategories = category ? getSubcategoriesForCategory(category) : [];

  const inp =
    "bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/30 focus:outline-none focus:border-red-500/60 transition-colors w-full";

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      {/* ── Steps Indicator ── */}
      <div className="flex items-center justify-between pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={cn(
              "flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer",
              step === 1 ? "text-red-500" : "text-white/50 hover:text-white",
            )}
          >
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full text-xs font-bold",
                step === 1 ? "bg-red-600 text-white" : "bg-white/10 text-white/50",
              )}
            >
              1
            </span>
            <span>1. Category</span>
          </button>

          <span className="text-white/20">/</span>

          <div
            className={cn(
              "flex items-center gap-2 text-xs font-semibold",
              step === 2 ? "text-red-500" : "text-white/40",
            )}
          >
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full text-xs font-bold",
                step === 2 ? "bg-red-600 text-white" : "bg-white/10 text-white/40",
              )}
            >
              2
            </span>
            <span>2. Subcategory & Details</span>
          </div>
        </div>

        {category && step === 2 && (
          <span className="hidden sm:inline-flex items-center gap-1.5 bg-white/5 border border-white/10 text-xs px-3 py-1 rounded-full text-white/80">
            <span className="text-white/40">Category:</span>
            <strong className="text-red-400">{category}</strong>
          </span>
        )}
      </div>

      {step === 1 ? (
        /* ── STEP 1: CATEGORY SELECTION ── */
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-red-500 text-xs font-bold tracking-[0.35em] uppercase mb-1">
                STEP 1 OF 2
              </p>
              <h1 className="text-3xl font-extrabold text-white">
                What do you need help with?
              </h1>
              <p className="text-white/60 text-sm mt-1">
                Select the category that best matches your issue so our dedicated department can resolve it fast.
              </p>
            </div>

            <div className="relative w-full sm:w-60">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-white/30" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search categories..."
                className="bg-white/5 border border-white/10 rounded-full pl-9 pr-4 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-red-500/60 w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredCategories.map((option) => {
              const isSelected = category === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => chooseCategory(option.value)}
                  className={cn(
                    "flex items-start gap-4 p-5 rounded-2xl border text-left transition-all hover:-translate-y-0.5 cursor-pointer group",
                    isSelected
                      ? "bg-red-600/10 border-red-500 shadow-md shadow-red-500/20"
                      : "bg-white/5 border-white/10 hover:border-white/30 hover:bg-white/[0.07]",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl transition-colors",
                      isSelected
                        ? "bg-red-600 text-white"
                        : "bg-white/5 border border-white/10 text-white/70 group-hover:text-red-400 group-hover:border-red-500/30",
                    )}
                  >
                    <CategoryIcon icon={option.icon} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-sm text-white group-hover:text-red-400 transition-colors">
                        {option.value}
                      </p>
                      <ArrowRight className="size-4 text-white/30 group-hover:text-red-400 group-hover:translate-x-1 transition-all" />
                    </div>
                    <p className="text-xs text-white/50 mt-1 leading-relaxed">
                      {option.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* ── STEP 2: SUBCATEGORY, DETAILS & EVIDENCE ── */
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 text-xs font-semibold text-white/60 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="size-4 text-red-500" />
              <span>Back to Categories</span>
            </button>
            <span className="text-xs text-white/40">STEP 2 OF 2</span>
          </div>

          {/* Critical Security Warning - Never ask for passwords/OTPs */}
          <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
            <ShieldAlert className="size-5 shrink-0 text-amber-400 mt-0.5" />
            <div>
              <p className="font-bold text-amber-300">Security & Privacy Reminder</p>
              <p className="mt-0.5 text-amber-200/90 leading-relaxed">
                Never submit passwords, Riot login credentials, email OTPs, or recovery codes. Team Fury staff will <strong>never</strong> ask for your password.
              </p>
            </div>
          </div>

          {formError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-200">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Error creating ticket</p>
                <p className="mt-0.5">{formError}</p>
              </div>
            </div>
          )}

          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
            {/* Subcategory Selection */}
            <div className="flex flex-col gap-2">
              <label className="text-xs text-white/70 font-semibold uppercase tracking-wider">
                Select Subcategory <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableSubcategories.map((sub) => {
                  const isChecked = subcategory === sub;
                  return (
                    <button
                      type="button"
                      key={sub}
                      onClick={() => setSubcategory(sub)}
                      className={cn(
                        "flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-xs font-medium transition-all cursor-pointer",
                        isChecked
                          ? "bg-red-600/15 border-red-500 text-white"
                          : "bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.06] hover:text-white",
                      )}
                    >
                      <span>{sub}</span>
                      {isChecked && <CheckCircle2 className="size-4 text-red-500" />}
                    </button>
                  );
                })}
              </div>
              {getIssue("subcategory") && (
                <p className="text-xs text-red-400">{getIssue("subcategory")}</p>
              )}
            </div>

            {/* Subject */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-white/70 font-medium">
                Subject <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your issue..."
                maxLength={140}
                required
                className={inp}
              />
              {getIssue("subject") && (
                <p className="text-xs text-red-400">{getIssue("subject")}</p>
              )}
            </div>

            {/* ── Category-Specific Dynamic Fields ── */}

            {/* 1. Account Purchase */}
            {category === "Account Purchase" && (
              <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-red-400 uppercase tracking-wider">
                    Purchase Information
                  </p>
                  <button
                    type="button"
                    onClick={() => setAccountPickerOpen(true)}
                    className="text-xs font-semibold text-white/80 hover:text-white bg-white/8 hover:bg-white/15 border border-white/15 hover:border-red-500/40 px-3.5 py-1.5 rounded-full transition-colors cursor-pointer"
                  >
                    {selectedAccount
                      ? "Change Account"
                      : `Browse & Select Account (${accounts.length})`}
                  </button>
                </div>

                {/* Selected Account Preview Card */}
                {selectedAccount ? (
                  <div className="flex items-center gap-3.5 p-3 rounded-xl bg-red-500/8 border border-red-500/30">
                    {selectedAccount.image ? (
                      <img
                        src={selectedAccount.image}
                        alt={selectedAccount.title}
                        className="w-16 h-16 rounded-lg object-cover shrink-0 bg-black/50"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                        <Gamepad2 className="size-6 text-red-400" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-bold text-red-400 bg-red-500/15 px-1.5 py-0.5 rounded">
                          {selectedAccount.slug}
                        </span>
                        <span className="text-xs text-white/50">
                          {selectedAccount.current_rank || "Unranked"}
                          {selectedAccount.region ? ` · ${selectedAccount.region}` : ""}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-white truncate mt-0.5">
                        {selectedAccount.title}
                      </p>
                      <p className="text-xs text-white/60 mt-0.5">
                        {selectedAccount.skins} Skins · {selectedAccount.knives} Knives ·{" "}
                        <span className="text-red-400 font-bold">
                          ₹{(selectedAccount.discounted_price > 0 ? selectedAccount.discounted_price : selectedAccount.price).toLocaleString("en-IN")}
                        </span>
                      </p>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAccountPickerOpen(true)}
                    className="w-full py-5 px-4 rounded-xl border border-dashed border-white/15 hover:border-red-500/45 bg-white/[0.02] hover:bg-white/[0.04] flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer"
                  >
                    <Gamepad2 className="size-6 text-red-400" />
                    <span className="text-xs font-semibold text-white">
                      Click to Choose an Account ({accounts.length} available)
                    </span>
                    <span className="text-[11px] text-white/45">
                      Opens the full account browser with search &amp; price sorting
                    </span>
                  </button>
                )}

                {/* Full-Screen Modal Window for Picking an Account (4 per row on desktop) */}
                {accountPickerOpen && (
                  <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-md"
                    onClick={() => setAccountPickerOpen(false)}
                  >
                    <div
                      className="w-full max-w-6xl max-h-[88vh] bg-[#111115] border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Modal Header */}
                      <div className="px-5 py-4 border-b border-white/10 bg-[#15151b] flex flex-wrap items-center justify-between gap-3 shrink-0">
                        <div>
                          <p className="text-[10px] font-bold tracking-[0.25em] uppercase text-red-500">
                            ACCOUNT PURCHASE
                          </p>
                          <h3 className="text-lg font-extrabold text-white">
                            Select an Account ({accounts.length} available)
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <div className="relative">
                            <Search className="size-3.5 text-white/35 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={accountQuery}
                              onChange={(e) => setAccountQuery(e.target.value)}
                              placeholder="Search title, slug, rank..."
                              className="w-56 sm:w-64 bg-white/5 border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-red-500"
                            />
                          </div>

                          <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-xl px-3 py-1.5">
                            <ArrowUpDown className="size-3.5 text-white/45" />
                            <select
                              value={accountSort}
                              onChange={(e) => setAccountSort(e.target.value as AccountSort)}
                              className="bg-transparent text-xs font-medium text-white focus:outline-none cursor-pointer"
                            >
                              <option value="recent" className="bg-[#18181c]">Most Recent</option>
                              <option value="price-asc" className="bg-[#18181c]">Price: Low → High</option>
                              <option value="price-desc" className="bg-[#18181c]">Price: High → Low</option>
                              <option value="skins" className="bg-[#18181c]">Most Skins</option>
                            </select>
                          </div>

                          <button
                            type="button"
                            onClick={() => setAccountPickerOpen(false)}
                            aria-label="Close account selector"
                            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/12 border border-white/10 flex items-center justify-center text-white/60 hover:text-white transition-colors cursor-pointer"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      </div>

                      {/* Modal Grid Body (4 accounts per row on desktop) */}
                      <div className="flex-1 overflow-y-auto p-5">
                        {accountsLoading ? (
                          <div className="py-16 flex items-center justify-center gap-2.5 text-sm text-white/50">
                            <Loader2 className="size-5 animate-spin text-red-400" />
                            <span>Loading live accounts...</span>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {accounts
                              .filter((a) => {
                                if (!accountQuery.trim()) return true;
                                const needle = accountQuery.trim().toLowerCase();
                                return (
                                  a.title.toLowerCase().includes(needle) ||
                                  a.slug.toLowerCase().includes(needle) ||
                                  (a.current_rank ?? "").toLowerCase().includes(needle) ||
                                  (a.region ?? "").toLowerCase().includes(needle)
                                );
                              })
                              .sort((a, b) => {
                                const pa = a.discounted_price > 0 ? a.discounted_price : a.price;
                                const pb = b.discounted_price > 0 ? b.discounted_price : b.price;
                                if (accountSort === "price-asc") return pa - pb;
                                if (accountSort === "price-desc") return pb - pa;
                                if (accountSort === "skins") return (b.skins ?? 0) - (a.skins ?? 0);
                                return 0;
                              })
                              .map((acc) => {
                                const effectivePrice =
                                  acc.discounted_price > 0 ? acc.discounted_price : acc.price;
                                const isPicked = selectedAccount?.id === acc.id;
                                return (
                                  <button
                                    key={acc.id}
                                    type="button"
                                    onClick={() => handleSelectAccount(acc)}
                                    className={cn(
                                      "group flex flex-col rounded-2xl border overflow-hidden text-left transition-all hover:-translate-y-0.5 cursor-pointer",
                                      isPicked
                                        ? "bg-red-600/15 border-red-500 ring-1 ring-red-500/40"
                                        : "bg-white/[0.03] border-white/10 hover:bg-white/[0.06] hover:border-red-500/45",
                                    )}
                                  >
                                    <div className="relative aspect-video w-full bg-black/50 overflow-hidden">
                                      {acc.image ? (
                                        <img
                                          src={acc.image}
                                          alt={acc.title}
                                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        />
                                      ) : (
                                        <div className="w-full h-full flex items-center justify-center">
                                          <Gamepad2 className="size-8 text-white/20" />
                                        </div>
                                      )}
                                      <span className="absolute top-2 left-2 text-[10px] font-mono font-bold bg-black/75 backdrop-blur-sm text-red-400 border border-white/10 px-2 py-0.5 rounded-md">
                                        {acc.slug}
                                      </span>
                                    </div>

                                    <div className="p-3.5 flex flex-col gap-1.5 flex-1">
                                      <p className="text-xs font-bold text-white line-clamp-2 group-hover:text-red-400 transition-colors">
                                        {acc.title}
                                      </p>
                                      <p className="text-[11px] text-white/50">
                                        {acc.current_rank || "Unranked"}
                                        {acc.region ? ` · ${acc.region}` : ""}
                                      </p>
                                      <div className="mt-auto pt-2 border-t border-white/8 flex items-center justify-between">
                                        <span className="text-[11px] text-white/60">
                                          {acc.skins} Skins{acc.knives > 0 ? ` · ${acc.knives} Knives` : ""}
                                        </span>
                                        <span className="text-sm font-extrabold text-red-400">
                                          ₹{effectivePrice.toLocaleString("en-IN")}
                                        </span>
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">
                      Order ID (Optional if Payment Ref provided)
                    </label>
                    <input
                      type="text"
                      value={orderId}
                      onChange={(e) => setOrderId(e.target.value)}
                      placeholder="e.g. TF-ORD-92812"
                      maxLength={120}
                      className={inp}
                    />
                    {getIssue("orderId") && (
                      <p className="text-xs text-red-400">{getIssue("orderId")}</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">
                      Product Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      placeholder="e.g. Kuronami Vandal Stacked Radiant"
                      maxLength={180}
                      className={inp}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-white/60 font-medium">
                    Payment Reference / UTR
                  </label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="e.g. UPI Ref / Bank Ref / Receipt number"
                    maxLength={120}
                    className={inp}
                  />
                  {getIssue("paymentReference") && (
                    <p className="text-xs text-red-400">{getIssue("paymentReference")}</p>
                  )}
                </div>
              </div>
            )}

            {/* 2. VP Top-Up */}
            {category === "VP Top-Up" && (
              <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <p className="text-xs font-bold text-red-400 uppercase tracking-wider">
                  VP Top-Up Details
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">
                      Riot ID <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={riotId}
                      onChange={(e) => setRiotId(e.target.value)}
                      placeholder="e.g. TenZ#NA1"
                      maxLength={100}
                      required
                      className={inp}
                    />
                    {getIssue("riotId") && (
                      <p className="text-xs text-red-400">{getIssue("riotId")}</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">
                      Server / Region <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      placeholder="e.g. India / APAC / NA / Europe"
                      maxLength={80}
                      required
                      className={inp}
                    />
                    {getIssue("region") && (
                      <p className="text-xs text-red-400">{getIssue("region")}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">VP Package</label>
                    <input
                      type="text"
                      value={vpPackage}
                      onChange={(e) => setVpPackage(e.target.value)}
                      placeholder="e.g. 5,350 VP"
                      maxLength={100}
                      className={inp}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">Order ID</label>
                    <input
                      type="text"
                      value={orderId}
                      onChange={(e) => setOrderId(e.target.value)}
                      placeholder="e.g. ORD-1092"
                      maxLength={120}
                      className={inp}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">Payment Reference</label>
                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="e.g. UPI / Transaction ID"
                      maxLength={120}
                      className={inp}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 3. Account Support */}
            {category === "Account Support" && (
              <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <p className="text-xs font-bold text-red-400 uppercase tracking-wider">
                  Account Ownership Reference
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">Order ID</label>
                    <input
                      type="text"
                      value={orderId}
                      onChange={(e) => setOrderId(e.target.value)}
                      placeholder="e.g. TF-ORD-4412"
                      maxLength={120}
                      className={inp}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">Account ID / Reference</label>
                    <input
                      type="text"
                      value={accountReference}
                      onChange={(e) => setAccountReference(e.target.value)}
                      placeholder="e.g. Account username or Team Fury listing code"
                      maxLength={120}
                      className={inp}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 4. Trade / Exchange */}
            {category === "Trade / Exchange" && (
              <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <p className="text-xs font-bold text-red-400 uppercase tracking-wider">
                  Trade Reference
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">Trade Reference ID</label>
                    <input
                      type="text"
                      value={tradeReference}
                      onChange={(e) => setTradeReference(e.target.value)}
                      placeholder="e.g. TRD-2024"
                      maxLength={120}
                      className={inp}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">Account Reference</label>
                    <input
                      type="text"
                      value={accountReference}
                      onChange={(e) => setAccountReference(e.target.value)}
                      placeholder="e.g. Account skins or value reference"
                      maxLength={120}
                      className={inp}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 5. Refund / Cancellation */}
            {category === "Refund / Cancellation" && (
              <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <p className="text-xs font-bold text-red-400 uppercase tracking-wider">
                  Refund & Cancellation Details
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">Order ID</label>
                    <input
                      type="text"
                      value={orderId}
                      onChange={(e) => setOrderId(e.target.value)}
                      placeholder="e.g. ORD-9821"
                      maxLength={120}
                      className={inp}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-white/60 font-medium">Payment Reference / UTR</label>
                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="e.g. Bank UTR / UPI Ref"
                      maxLength={120}
                      className={inp}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-white/60 font-medium">
                    Reason for Refund <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="e.g. Duplicate payment, wrong package selected, or order cancelled"
                    maxLength={500}
                    required
                    className={inp}
                  />
                  {getIssue("refundReason") && (
                    <p className="text-xs text-red-400">{getIssue("refundReason")}</p>
                  )}
                </div>
              </div>
            )}

            {/* 6. Report an Issue / Complaint */}
            {category === "Report an Issue / Complaint" && (
              <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <p className="text-xs font-bold text-red-400 uppercase tracking-wider">
                  Incident Information
                </p>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-white/60 font-medium">Relevant Order ID (Optional)</label>
                  <input
                    type="text"
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                    placeholder="e.g. ORD-12345 (if applicable)"
                    maxLength={120}
                    className={inp}
                  />
                </div>
              </div>
            )}

            {/* Description */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs text-white/70 font-medium">
                  Detailed Description <span className="text-red-500">*</span>
                </label>
                <span className="text-[11px] text-white/30">{description.length}/5000</span>
              </div>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain your issue in detail: what happened, timestamps, error codes, and what assistance is needed..."
                rows={5}
                maxLength={5000}
                required
                className={`${inp} resize-none`}
              />
              {getIssue("description") && (
                <p className="text-xs text-red-400">{getIssue("description")}</p>
              )}
            </div>

            {/* Attachments */}
            <div className="flex flex-col gap-2">
              <label className="text-xs text-white/70 font-medium">
                Screenshots / Supporting Files (Optional)
              </label>

              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-white/[0.02] p-6 text-center hover:border-red-500/50 hover:bg-white/[0.04] transition-all cursor-pointer"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  onChange={addFiles}
                  className="hidden"
                />
                <Upload className="size-5 text-white/50 mb-2" />
                <p className="text-xs font-semibold text-white">Click to upload screenshots</p>
                <p className="text-[11px] text-white/40 mt-0.5">
                  JPG, PNG, WEBP, or GIF up to 5 MB each (Max {MAX_ATTACHMENTS})
                </p>
              </div>

              {images.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-2">
                  {images.map((image, index) => (
                    <div
                      key={image.url}
                      className="relative flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2 pr-3"
                    >
                      <img
                        src={image.url}
                        alt="Evidence"
                        className="size-10 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-white">{image.file.name}</p>
                        <p className="text-[10px] text-white/40">{formatFileSize(image.file.size)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeImage(index);
                        }}
                        className="rounded-lg p-1 text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {fileError && (
                <p className="text-xs text-red-400 flex items-center gap-1 mt-1">
                  <AlertCircle className="size-3.5" />
                  {fileError}
                </p>
              )}
            </div>

            {/* Security note */}
            <div className="flex items-center gap-2 rounded-xl bg-white/[0.03] border border-white/5 p-3 text-xs text-white/50">
              <ShieldCheck className="size-4 text-emerald-400 shrink-0" />
              <span>
                Your ticket and attachments are encrypted and only accessible to authorized Team Fury staff.
              </span>
            </div>

            {/* Submit Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs text-white/60 hover:text-white transition-colors cursor-pointer"
              >
                &larr; Choose different category
              </button>

              <button
                type="submit"
                disabled={submitting || !subject.trim() || !description.trim() || !subcategory}
                className="bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 px-8 rounded-full transition-all hover:scale-105 active:scale-95 shadow-lg shadow-red-500/30 text-sm cursor-pointer"
              >
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" />
                    Submitting...
                  </span>
                ) : (
                  "Submit Ticket"
                )}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}