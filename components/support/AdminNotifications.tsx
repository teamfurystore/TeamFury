"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  CheckCheck,
  ChevronRight,
  MessageSquare,
  ShieldCheck,
  TicketPlus,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import type { AdminNotificationRow } from "@/lib/types";
import { adminTicketPath, cn, formatRelative } from "@/lib/utils";

const POLL_MS = 15_000;

interface AdminNotificationState {
  notifications: AdminNotificationRow[];
  unreadCount: number;
}

interface Toast {
  id: string;
  title: string;
  body: string | null;
  ticketCode: string | null;
}

export function AdminNotifications() {
  const router = useRouter();
  const [state, setState] = useState<AdminNotificationState>({
    notifications: [],
    unreadCount: 0,
  });
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [soundOn, setSoundOn] = useState(true);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | "unsupported">(
    "default",
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const seenIdsRef = useRef<Set<string> | null>(null);
  const soundOnRef = useRef(true);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("fury-admin-sound");
      if (stored === "off") {
        setSoundOn(false);
        soundOnRef.current = false;
      }
    } catch {
      // localStorage can be blocked; default to sound on.
    }

    setPushPermission("Notification" in window ? Notification.permission : "unsupported");
  }, []);

  function primeAudio() {
    try {
      if (!audioContextRef.current) {
        const AudioCtor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        audioContextRef.current = new AudioCtor();
      }
      void audioContextRef.current.resume().catch(() => undefined);
    } catch {
      // Audio is best-effort and may be blocked until a user gesture.
    }
  }

  const playChime = useCallback(() => {
    if (!soundOnRef.current) return;

    try {
      const context = audioContextRef.current;
      if (!context) return;

      const start = context.currentTime;
      const gain = context.createGain();
      gain.connect(context.destination);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);

      const first = context.createOscillator();
      first.type = "sine";
      first.frequency.setValueAtTime(880, start);
      first.frequency.exponentialRampToValueAtTime(1320, start + 0.14);
      first.connect(gain);
      first.start(start);
      first.stop(start + 0.36);

      const second = context.createOscillator();
      second.type = "triangle";
      second.frequency.setValueAtTime(1760, start + 0.08);
      const secondGain = context.createGain();
      secondGain.gain.setValueAtTime(0.0001, start);
      secondGain.gain.exponentialRampToValueAtTime(0.035, start + 0.1);
      secondGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
      second.connect(secondGain);
      secondGain.connect(context.destination);
      second.start(start + 0.08);
      second.stop(start + 0.32);
    } catch {
      // Ignore audio failures.
    }
  }, []);

  const pushToast = useCallback((toast: Toast) => {
    setToasts((current) => [...current.slice(-2), toast]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== toast.id));
    }, 7_000);
  }, []);

  const announce = useCallback(
    (items: AdminNotificationRow[]) => {
      if (items.length === 0) return;
      const newest = items[0];

      pushToast({
        id: newest.id,
        title: newest.title,
        body: newest.body,
        ticketCode: newest.ticket?.ticket_code ?? null,
      });
      playChime();

      if ("Notification" in window && Notification.permission === "granted") {
        if (document.visibilityState !== "visible") {
          try {
            const browserNotification = new Notification(newest.title, {
              body: newest.body ?? "New activity on a Team Fury support ticket.",
              tag: `fury-${newest.id}`,
              icon: "/icon.svg",
            });
            browserNotification.onclick = () => {
              window.focus();
              if (newest.ticket?.ticket_code) {
                router.push(adminTicketPath(newest.ticket.ticket_code));
              }
              browserNotification.close();
            };
          } catch {
            // Some browsers disallow constructing notifications outside a SW.
          }
        }
      }
    },
    [playChime, pushToast, router],
  );

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as AdminNotificationState;
      const notifications = data.notifications ?? [];

      if (seenIdsRef.current === null) {
        seenIdsRef.current = new Set(notifications.map((item) => item.id));
      } else {
        const fresh = notifications.filter(
          (item) => !seenIdsRef.current?.has(item.id) && !item.is_read,
        );
        notifications.forEach((item) => seenIdsRef.current?.add(item.id));
        if (fresh.length > 0) announce(fresh);
      }

      setState({ notifications, unreadCount: data.unreadCount ?? 0 });
    } catch {
      // Keep last state; retry on the next poll.
    }
  }, [announce]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));

    const timer = window.setInterval(load, POLL_MS);
    return () => window.clearInterval(timer);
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

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    soundOnRef.current = next;
    try {
      window.localStorage.setItem("fury-admin-sound", next ? "on" : "off");
    } catch {
      // Ignore storage failures.
    }
    if (next) {
      primeAudio();
      playChime();
    }
  }

  async function enablePush() {
    primeAudio();
    if (!("Notification" in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPushPermission(result);
      if (result === "granted") {
        new Notification("Team Fury alerts enabled", {
          body: "New tickets and player replies will trigger a browser alert.",
          icon: "/icon.svg",
        });
      }
    } catch {
      // Permission request can fail in embedded browsers.
    }
  }

  async function markAllRead() {
    setBusyId("all");
    try {
      const response = await fetch("/api/admin/notifications", {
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

  async function openNotification(notification: AdminNotificationRow) {
    setBusyId(notification.id);
    try {
      if (!notification.is_read) {
        await fetch("/api/admin/notifications", {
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
      router.push(adminTicketPath(notification.ticket.ticket_code));
    }
  }

  function openToast(toast: Toast) {
    setToasts((current) => current.filter((item) => item.id !== toast.id));
    if (toast.ticketCode) router.push(adminTicketPath(toast.ticketCode));
  }

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => {
            primeAudio();
            setOpen((value) => !value);
          }}
          className={cn(
            "relative grid size-9 place-items-center rounded-lg border transition",
            open
              ? "border-red-500/40 bg-red-500/10 text-red-300"
              : "border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-100",
          )}
          aria-label={
            state.unreadCount > 0
              ? `Admin notifications, ${state.unreadCount} unread`
              : "Admin notifications"
          }
          aria-expanded={open}
          aria-haspopup="menu"
        >
          {state.unreadCount > 0 ? (
            <BellRing className="size-4.5" />
          ) : (
            <Bell className="size-4.5" />
          )}
          {state.unreadCount > 0 ? (
            <span className="pulse-ring absolute -top-1.5 -right-1.5 grid min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
              {state.unreadCount > 99 ? "99+" : state.unreadCount}
            </span>
          ) : null}
        </button>

        {open ? (
          <div
            className="animate-fade-up absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/98 shadow-2xl shadow-black/70 backdrop-blur"
            role="menu"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-white">Admin notifications</p>
                <p className="text-[11px] text-zinc-500">
                  {state.unreadCount > 0 ? `${state.unreadCount} unread` : "All caught up"}
                </p>
              </div>
              {state.unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={busyId === "all"}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-400 transition hover:text-white disabled:opacity-50"
                >
                  <CheckCheck className="size-3.5" />
                  Mark all read
                </button>
              ) : null}
            </div>

            <div className="max-h-[20rem] overflow-y-auto">
              {loading && state.notifications.length === 0 ? (
                <div className="space-y-3 p-4">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="skeleton h-14 w-full" />
                  ))}
                </div>
              ) : state.notifications.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <ShieldCheck className="mx-auto mb-2 size-6 text-zinc-600" />
                  <p className="text-sm font-medium text-zinc-300">No admin alerts yet</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    New tickets and player replies land here.
                  </p>
                </div>
              ) : (
                state.notifications.map((notification) => (
                  <button
                    key={notification.id}
                    type="button"
                    role="menuitem"
                    onClick={() => openNotification(notification)}
                    disabled={busyId === notification.id}
                    className={cn(
                      "group flex w-full items-start gap-3 border-b border-zinc-800/60 px-4 py-3 text-left transition last:border-b-0 hover:bg-zinc-900/80 disabled:opacity-60",
                      !notification.is_read && "bg-red-500/[0.045]",
                    )}
                  >
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border border-zinc-800 bg-zinc-900">
                      {notification.type === "new_ticket" ? (
                        <TicketPlus className="size-3.5 text-red-400" />
                      ) : (
                        <MessageSquare className="size-3.5 text-amber-400" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span
                          className={cn(
                            "text-xs leading-snug",
                            notification.is_read
                              ? "font-medium text-zinc-300"
                              : "font-semibold text-white",
                          )}
                        >
                          {notification.title}
                        </span>
                        {!notification.is_read ? (
                          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-red-500" />
                        ) : null}
                      </span>
                      {notification.body ? (
                        <span className="mt-0.5 line-clamp-2 block text-[11px] leading-relaxed text-zinc-500">
                          {notification.body}
                        </span>
                      ) : null}
                      <span className="mt-1 flex items-center gap-1 text-[10px] text-zinc-600">
                        {formatRelative(notification.created_at)}
                        <ChevronRight className="size-3 opacity-0 transition group-hover:opacity-100" />
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="space-y-2 border-t border-zinc-800 bg-zinc-900/40 px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-500">Alert sound</span>
                <button
                  type="button"
                  onClick={toggleSound}
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 px-2 py-1 text-[10px] font-semibold text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                >
                  {soundOn ? <Volume2 className="size-3" /> : <VolumeX className="size-3" />}
                  {soundOn ? "On" : "Muted"}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-500">Browser push</span>
                {pushPermission === "granted" ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-300">
                    <BellRing className="size-3" />
                    Enabled
                  </span>
                ) : pushPermission === "unsupported" ? (
                  <span className="text-[10px] text-zinc-600">Not supported</span>
                ) : (
                  <button
                    type="button"
                    onClick={enablePush}
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 px-2 py-1 text-[10px] font-semibold text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                  >
                    <Bell className="size-3" />
                    {pushPermission === "denied" ? "Blocked" : "Enable"}
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="pointer-events-none fixed top-20 right-3 z-[60] flex w-[min(21rem,calc(100vw-1.5rem))] flex-col gap-2 sm:right-5">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="animate-toast-in pointer-events-auto overflow-hidden rounded-xl border border-red-500/35 bg-zinc-950/98 shadow-2xl shadow-black/60 backdrop-blur"
          >
            <div className="flex items-start gap-3 p-3.5">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-red-500/30 bg-red-500/10">
                <BellRing className="size-4 text-red-400" />
              </span>
              <button
                type="button"
                onClick={() => openToast(toast)}
                className="min-w-0 flex-1 text-left"
              >
                <p className="text-xs font-semibold text-white">{toast.title}</p>
                {toast.body ? (
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-zinc-400">
                    {toast.body}
                  </p>
                ) : null}
                <p className="mt-1 text-[10px] font-semibold text-red-400">Open ticket →</p>
              </button>
              <button
                type="button"
                onClick={() =>
                  setToasts((current) => current.filter((item) => item.id !== toast.id))
                }
                className="text-zinc-600 transition hover:text-zinc-300"
                aria-label="Dismiss notification"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <div className="h-0.5 w-full bg-red-500/40" />
          </div>
        ))}
      </div>
    </>
  );
}
