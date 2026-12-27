"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect } from "react";
import type { LiveData } from "@/lib/store/live";
import { messageStore } from "@/lib/store/settings";

const REFRESH_MS = 30_000;
const Context = createContext<LiveData | null>(null);

export function LiveProvider({ live, children }: { live: LiveData; children: React.ReactNode }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) router.refresh(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [router]);
  return <Context.Provider value={live}>{children}</Context.Provider>;
}

export function useLive(): LiveData {
  const value = useContext(Context);
  if (!value) throw new Error("useLive needs LiveProvider");
  return value;
}

/** Conversations with this device's read, star and done marks and replies applied, newest first. */
export function useConversations() {
  const { conversations } = useLive();
  const { marks } = messageStore.use();
  return conversations.map((c) => {
    const mark = marks[c.id] ?? {};
    return { ...c, unread: mark.read === undefined ? c.unread : !mark.read, done: !!mark.done, starred: !!mark.starred, replies: mark.replies ?? [] };
  });
}

export function LivePill() {
  const { visitors } = useLive();
  return (
    <p className="control no-print shrink-0 cursor-default" title="People on your website right now">
      <span className="live-dot" aria-hidden="true" />
      <span><strong>{visitors.toLocaleString("en-IN")}</strong> live now</span>
    </p>
  );
}
