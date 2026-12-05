"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  MessageSquare,
  RefreshCw,
} from "lucide-react";

import type { UserNotificationRow } from "@/lib/types";
import { cn, formatRelative, ticketPath } from "@/lib/utils";

interface NotificationState {
  notifications: UserNotificationRow[];
  unreadCount: number;
}

const POLL_MS = 15_000;

function NotificationTypeIcon({ type }: { type: UserNotificationRow["type"] }) {
  if (type === "ticket_resolved") {
    return <CheckCircle2 className="size-4 text-emerald-400" />;
  }
  if (type === "status_changed") {
    return <RefreshCw className="size-4 text-purple-400" />;
  }
  return <MessageSquare className="size-4 text-red-400" />;
}

export function NotificationBell() {
  const router = useRouter();
  const [state, setState] = useState<NotificationState>({
    notifications: [],
    unreadCount: 0,
  });
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as NotificationState;
      setState({
        notifications: data.notifications ?? [],
        unreadCount: data.unreadCount ?? 0,
      });
    } catch {
      // Best-effort
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));

    const timer = window.setInterval(load, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function markAllRead() {
    setBusyId("all");
    try {
      const response = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (response.ok) {
        setState((current) => ({
          notifications: current.notifications.map((item) => ({ ...item, is_read: true })),
          unreadCount: 0,
        }));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function openNotification(notification: UserNotificationRow) {
    setBusyId(notification.id);
    try {
      if (!notification.is_read) {
        await fetch("/api/notifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: notification.id }),
        });
        setState((current) => ({
          notifications: current.notifications.map((item) =>
            item.id === notification.id ? { ...item, is_read: true } : item,
          ),
          unreadCount: Math.max(0, current.unreadCount - 1),
        }));
      }
    } finally {
      setBusyId(null);
      setOpen(false);
    }

    if (notification.ticket?.ticket_code) {
      router.push(ticketPath(notification.ticket.ticket_code));
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "relative grid size-10 place-items-center rounded-full border transition-all cursor-pointer",
          open
            ? "border-red-500/60 bg-red-500/15 text-red-300 shadow-[0_0_12px_rgba(239,68,68,0.3)]"
            : "border-white/10 bg-[#16161d] text-zinc-300 hover:border-white/20 hover:text-white",
        )}
        aria-label="Notifications"
        aria-expanded={open}
      >
        {state.unreadCount > 0 ? (
          <BellRing className="size-4.5 text-red-400 animate-wiggle" />
        ) : (
          <Bell className="size-4.5 text-zinc-400" />
        )}
        {state.unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 grid min-w-4.5 h-4.5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-black text-white shadow-[0_0_8px_rgba(239,68,68,0.8)]">
            {state.unreadCount > 99 ? "99+" : state.unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className="absolute right-0 z-50 mt-2.5 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-white/10 bg-[#101015] shadow-2xl shadow-black/80 backdrop-blur-xl animate-fade-in"
          role="menu"
        >
          <div className="flex items-center justify-between border-b border-white/8 px-4 py-3 bg-[#15151c]">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white">COMMS FEED</p>
              <p className="text-[11px] text-zinc-400">
                {state.unreadCount > 0
                  ? `${state.unreadCount} unread transmissions`
                  : "All tickets up to date"}
              </p>
            </div>
            {state.unreadCount > 0 ? (
              <button
                type="button"
                onClick={markAllRead}
                disabled={busyId === "all"}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-red-400 transition hover:text-red-300 cursor-pointer disabled:opacity-50"
              >
                <CheckCheck className="size-3.5" />
                Clear unread
              </button>
            ) : null}
          </div>

          <div className="max-h-[22rem] overflow-y-auto divide-y divide-white/5">
            {loading && state.notifications.length === 0 ? (
              <div className="space-y-2.5 p-4">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="h-14 w-full rounded-xl bg-white/5 animate-pulse" />
                ))}
              </div>
            ) : state.notifications.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Bell className="mx-auto size-7 text-zinc-600" />
                <p className="mt-2 text-xs font-semibold text-zinc-300">No Notifications</p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Ticket updates and staff responses will appear here.
                </p>
              </div>
            ) : (
              state.notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => openNotification(notification)}
                  disabled={busyId === notification.id}
                  className={cn(
                    "flex w-full items-start gap-3 p-3.5 text-left transition hover:bg-white/5 cursor-pointer",
                    !notification.is_read ? "bg-red-500/[0.06]" : "bg-transparent",
                  )}
                >
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5">
                    <NotificationTypeIcon type={notification.type} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-zinc-200">
                        {notification.title}
                      </span>
                      <span className="shrink-0 text-[10px] text-zinc-500 font-mono">
                        {formatRelative(notification.created_at)}
                      </span>
                    </span>
                    {notification.body ? (
                      <span className="mt-0.5 block line-clamp-2 text-[11px] text-zinc-400">
                        {notification.body}
                      </span>
                    ) : null}
                    {notification.ticket ? (
                      <span className="mt-1.5 inline-block font-mono text-[10px] font-bold text-red-400">
                        {notification.ticket.ticket_code}
                      </span>
                    ) : null}
                  </span>
                  <ChevronRight className="mt-1 size-4 shrink-0 text-zinc-600" />
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

