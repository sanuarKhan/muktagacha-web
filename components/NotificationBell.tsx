"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

/** "2 minutes ago" without pulling in a date library. */
function timeAgo(iso: string): string {
  const secs = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (secs < 60) return "just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString();
}

/**
 * The bell. Polls the unread count every 60s — cheap, and avoids the cost and
 * complexity of websockets at this scale. Full list is only fetched when the
 * panel is actually opened.
 */
export default function NotificationBell() {
  const { user, token } = useAuth();
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const refreshCount = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.get<{ count: number }>("/notifications/unread-count", token);
      setCount(res.count);
    } catch {
      // Silent: a failed badge poll must never disrupt the page.
    }
  }, [token]);

  useEffect(() => {
    if (!user || !token) return;
    refreshCount();
    const t = setInterval(refreshCount, 60_000);
    return () => clearInterval(t);
  }, [user, token, refreshCount]);

  // Close when clicking outside the panel.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  async function openPanel() {
    setOpen((v) => !v);
    if (open || !token) return;
    setLoading(true);
    try {
      setItems(await api.get<NotificationRow[]>("/notifications", token));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  async function markAllRead() {
    if (!token) return;
    try {
      await api.patch("/notifications/read-all", {}, token);
      setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
      setCount(0);
    } catch {
      /* non-fatal */
    }
  }

  async function openItem(n: NotificationRow) {
    if (!n.readAt && token) {
      try {
        await api.patch(`/notifications/${n.id}/read`, {}, token);
        setCount((c) => Math.max(0, c - 1));
      } catch {
        /* non-fatal */
      }
    }
    setOpen(false);
  }

  if (!user) return null;

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={openPanel}
        aria-label={count > 0 ? `${count} unread notifications` : "Notifications"}
        className="relative p-2 rounded-lg hover:bg-[var(--color-cream-100)] transition-colors"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-[var(--color-ink-900)]"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[11px] font-semibold flex items-center justify-center">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-[var(--color-border)] bg-white shadow-lg overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--color-border)]">
            <span className="font-medium text-sm text-[var(--color-ink-900)]">Notifications</span>
            {count > 0 && (
              <button
                onClick={markAllRead}
                className="text-xs text-[var(--color-emerald-700)] hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[22rem] overflow-y-auto">
            {loading ? (
              <p className="px-4 py-6 text-sm text-center text-[var(--color-ink-500)]">Loading…</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-sm text-center text-[var(--color-ink-500)]">
                Nothing yet. New orders will appear here.
              </p>
            ) : (
              items.map((n) => {
                const inner = (
                  <>
                    <div className="flex items-start gap-2">
                      {!n.readAt && (
                        <span className="mt-1.5 w-2 h-2 rounded-full bg-[var(--color-emerald-600)] flex-shrink-0" />
                      )}
                      <div className={n.readAt ? "pl-4" : ""}>
                        <p className="text-sm font-medium text-[var(--color-ink-900)]">{n.title}</p>
                        <p className="text-xs text-[var(--color-ink-600)] mt-0.5">{n.body}</p>
                        <p className="text-[11px] text-[var(--color-ink-400)] mt-1">
                          {timeAgo(n.createdAt)}
                        </p>
                      </div>
                    </div>
                  </>
                );
                const cls = `block w-full text-left px-4 py-3 border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-cream-50)] transition-colors ${
                  n.readAt ? "" : "bg-[var(--color-emerald-50)]/40"
                }`;
                return n.link ? (
                  <Link key={n.id} href={n.link} className={cls} onClick={() => openItem(n)}>
                    {inner}
                  </Link>
                ) : (
                  <button key={n.id} className={cls} onClick={() => openItem(n)}>
                    {inner}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
