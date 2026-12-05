import type { ReactNode } from "react";

export default function SupportLayout({ children }: { children: ReactNode }) {
  return (
    <div className="w-full min-h-[calc(100vh-80px)] bg-[#0d0d0d] text-white">
      <div className="max-w-6xl mx-auto px-6 py-10 sm:py-14">
        {children}
      </div>
    </div>
  );
}
