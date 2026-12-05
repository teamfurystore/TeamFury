import Link from "next/link";
import { Flame } from "lucide-react";

import { cn } from "@/lib/utils";

export function FuryMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-gradient-to-br from-red-500 to-red-800 shadow-[0_0_24px_-6px_rgba(239,68,68,0.9)]",
        className,
      )}
    >
      <span className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.35),transparent_55%)]" />
      <Flame className="relative size-5 text-white" strokeWidth={2.4} />
    </span>
  );
}

export function Logo({
  href = "/",
  subtitle,
  className,
}: {
  href?: string;
  subtitle?: string;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("group flex items-center gap-2.5", className)}>
      <FuryMark />
      <span className="leading-none">
        <span className="font-display block text-[15px] font-extrabold tracking-[0.18em] text-white uppercase">
          Team Fury
        </span>
        <span className="mt-1 block text-[9px] font-semibold tracking-[0.28em] text-zinc-500 uppercase">
          {subtitle ?? "Player Support"}
        </span>
      </span>
    </Link>
  );
}
