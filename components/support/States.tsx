import type { ReactNode } from "react";
import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageHeading({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/10",
        className,
      )}
    >
      <div>
        {eyebrow && (
          <p className="text-red-500 text-xs font-bold tracking-[0.35em] uppercase mb-2">
            {eyebrow}
          </p>
        )}
        <h1 className="text-3xl md:text-4xl font-extrabold text-white">
          {title}
        </h1>
        {description && (
          <p className="text-white/60 text-sm mt-1 max-w-2xl">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/10 bg-white/5 p-10 sm:p-14 text-center flex flex-col items-center justify-center gap-3",
        className,
      )}
    >
      <div className="size-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/50 mb-1">
        {icon ?? <Inbox className="size-6 text-white/50" />}
      </div>
      <h3 className="text-lg font-bold text-white">{title}</h3>
      {description && (
        <p className="text-sm text-white/50 max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description = "We could not load this right now. Please try again.",
  className,
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-red-500/20 bg-red-600/10 p-10 text-center flex flex-col items-center justify-center gap-3",
        className,
      )}
    >
      <div className="size-14 rounded-2xl bg-red-600/20 border border-red-500/30 flex items-center justify-center text-red-400 mb-1">
        <AlertTriangle className="size-6" />
      </div>
      <h3 className="text-lg font-bold text-white">{title}</h3>
      <p className="text-sm text-white/60 max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      <button
        onClick={() => window.location.reload()}
        className="mt-3 inline-flex items-center gap-2 rounded-full border border-red-500/40 bg-red-600/20 px-5 py-2 text-xs font-semibold text-red-200 hover:bg-red-600/30 transition-all cursor-pointer"
      >
        <RefreshCw className="size-3.5" />
        Try again
      </button>
    </div>
  );
}
