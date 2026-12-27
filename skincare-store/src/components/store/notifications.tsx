"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { timeAgo } from "@/lib/store/live";
import { noticeStore } from "@/lib/store/settings";
import { Icon } from "./icons";
import { useConversations, useLive } from "./live";

const ICONS = { orders: "cart", waiting: "clock", messages: "chat" } as const;

export function Notifications() {
  const { notices, now } = useLive();
  const conversations = useConversations();
  const settings = noticeStore.use();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const shown = notices.filter(
    (n) => settings[n.kind] && (n.kind !== "messages" || conversations.some((c) => c.id === n.id && c.unread && !c.done))
  );
  const fresh = shown.filter((n) => n.at > settings.readAt).length;

  return (
    <div ref={box}>
      <button type="button" className="dock-item" aria-expanded={open} aria-label={fresh ? `Notifications, ${fresh} new` : "Notifications"} onClick={() => setOpen(!open)}>
        <Icon name="bell" />
        {fresh > 0 && <span className="dock-dot" aria-hidden="true" />}
      </button>
      {open && (
        <section className="notices" aria-label="Notifications">
          <div className="flex items-center justify-between gap-3 px-4 py-2">
            <h2 className="font-semibold">Notifications</h2>
            <button type="button" className="min-h-[40px] text-sm font-semibold disabled:opacity-50" disabled={!fresh} onClick={() => noticeStore.save({ readAt: now })}>Mark all read</button>
          </div>
          {!shown.length && <p className="muted border-t border-[var(--line)] px-4 py-5 text-sm">Nothing new.</p>}
          {shown.map((n) => (
            <Link key={n.id} href={n.href} onClick={() => setOpen(false)} className="flex items-center gap-3 border-t border-[var(--line)] px-4 py-3" style={n.at > settings.readAt ? { background: "var(--well)" } : undefined}>
              <span className="well grid h-9 w-9 shrink-0 place-items-center !rounded-full"><Icon name={ICONS[n.kind]} /></span>
              <span className="min-w-0 text-sm">
                <span className="block font-medium">{n.text}</span>
                <span className="muted">{timeAgo(n.at, now)}{n.at > settings.readAt && " · new"}</span>
              </span>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
