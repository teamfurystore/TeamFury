"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function SupportError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[support error]", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl py-16 text-center space-y-5">
      <div className="inline-grid size-14 place-items-center rounded-2xl border border-red-500/30 bg-red-500/10 text-red-400">
        <AlertTriangle className="size-6" />
      </div>
      <h2 className="text-xl font-bold uppercase tracking-tight text-white font-mono">
        Support Signal Interrupted
      </h2>
      <p className="text-xs text-zinc-400 leading-relaxed max-w-sm mx-auto">
        Unable to load support operations. Please verify your connection or try reconnecting.
      </p>
      <button
        onClick={reset}
        className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-[0_0_15px_rgba(239,68,68,0.5)] transition hover:bg-red-500 cursor-pointer"
      >
        <RefreshCw className="size-3.5" />
        Retry Connection
      </button>
    </div>
  );
}

