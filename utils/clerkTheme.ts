// Clean, unified white theme for Clerk authentication
export const clerkAppearance = {
  variables: {
    colorPrimary: "#ef4444", // Team Fury vibrant red
    colorBackground: "#ffffff",
    colorInputBackground: "#ffffff",
    colorInputText: "#0f172a",
    colorText: "#0f172a",
    colorTextSecondary: "#64748b",
    colorDanger: "#ef4444",
    colorSuccess: "#10b981",
    borderRadius: "0.75rem",
    fontFamily: "var(--font-geist), Arial, Helvetica, sans-serif",
  },
  elements: {
    rootBox: "w-full max-w-[420px] mx-auto",
    // cardBox holds the entire white card, border, rounded corners, and shadow as ONE unified box
    cardBox:
      "w-full bg-white rounded-2xl border border-slate-200/90 shadow-[0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden",
    // card inside cardBox has no separate background, border, or rounded corners so it doesn't overlap
    card: "w-full bg-transparent shadow-none border-none rounded-none p-6 sm:p-8",
    headerTitle: "text-slate-900 font-extrabold text-2xl tracking-tight text-center",
    headerSubtitle: "text-slate-500 text-sm text-center mt-1",
    socialButtonsBlockButton:
      "bg-white hover:bg-slate-50/80 border border-slate-200 text-slate-700 font-semibold text-sm rounded-xl py-3 px-4 transition-all duration-150 shadow-sm hover:shadow cursor-pointer",
    socialButtonsBlockButtonText: "text-slate-700 text-sm font-semibold",
    dividerLine: "bg-slate-200",
    dividerText: "text-slate-400 text-xs font-semibold uppercase tracking-wider bg-white px-3",
    formFieldLabel: "text-slate-700 text-xs font-semibold uppercase tracking-wider mb-1",
    formFieldInput:
      "bg-white border border-slate-300 focus:border-red-600 focus:ring-2 focus:ring-red-600/20 rounded-xl text-slate-900 placeholder-slate-400 text-sm py-2.5 px-3.5 transition-all outline-none",
    formButtonPrimary:
      "bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold py-3.5 px-4 rounded-xl text-sm tracking-wider uppercase transition-all duration-150 shadow-md hover:shadow-lg shadow-red-600/25 active:scale-[0.99] cursor-pointer",
    // footer flows seamlessly inside cardBox with a subtle divider
    footer: "bg-slate-50/80 border-t border-slate-100",
    footerAction: "py-3 px-6",
    footerActionLink: "text-red-600 hover:text-red-700 font-bold underline underline-offset-4 cursor-pointer",
    footerActionText: "text-slate-500 text-xs",
    identityPreviewText: "text-slate-900 font-medium text-sm",
    identityPreviewEditButton: "text-red-600 hover:text-red-700 text-xs font-semibold",
    formResendCodeLink: "text-red-600 hover:text-red-700 text-xs font-semibold cursor-pointer",
    otpCodeFieldInput: "border-slate-300 bg-white text-slate-900 focus:border-red-600 rounded-lg",
  },
};
