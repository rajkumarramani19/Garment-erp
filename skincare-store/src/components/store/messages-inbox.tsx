"use client";

import clsx from "clsx";
import { useState } from "react";
import { lastMessage, timeAgo } from "@/lib/store/live";
import { messageStore, type Reply } from "@/lib/store/settings";
import { Icon } from "./icons";
import { useConversations, useLive } from "./live";

const TABS = ["Open", "Unread", "Done"] as const;
const CHANNELS = ["All", "WhatsApp", "Instagram"] as const;
const QUICK = ["Thanks! I'm on it.", "Your order ships today.", "I've updated the address."];
const initials = (name: string) => name.split(" ").map((w) => w[0]).join("").slice(0, 2);

export function MessagesInbox() {
  const { now } = useLive();
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>("All");
  const all = useConversations().filter((c) => channel === "All" || c.channel === channel);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Open");
  const [chosen, setChosen] = useState<string | null>(null);
  const [text, setText] = useState("");

  // the open conversation stays listed under Unread after opening it marks it read
  const list = all.filter((c) => (tab === "Done" ? c.done : !c.done && (tab === "Open" || c.unread || c.id === chosen)));
  const active = list.find((c) => c.id === chosen) ?? list[0];
  const onPhoneThread = !!active && active.id === chosen;

  function mark(id: string, change: { done?: boolean; read?: boolean; starred?: boolean; replies?: Reply[] }) {
    const { marks } = messageStore.get();
    messageStore.save({ marks: { ...marks, [id]: { ...marks[id], ...change } } });
  }
  function open(id: string) {
    setChosen(id);
    setText("");
    mark(id, { read: true });
  }
  function reply() {
    if (!active || !text.trim()) return;
    mark(active.id, { read: true, replies: [...active.replies, { text: text.trim(), at: Date.now() }] });
    setChosen(active.id);
    setText("");
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[320px_1fr]">
      <section className={clsx("panel min-w-0 p-3 lg:block lg:min-h-[560px]", onPhoneThread && "hidden")} aria-label="Conversations">
        <div className="seg mb-2" role="group" aria-label="Channel">
          {CHANNELS.map((c) => (
            <button key={c} type="button" className="flex-1" aria-pressed={channel === c} onClick={() => { setChannel(c); setChosen(null); setText(""); }}>{c}</button>
          ))}
        </div>
        <div className="seg mb-3" role="group" aria-label="Show">
          {TABS.map((t) => (
            <button key={t} type="button" className="flex-1" aria-pressed={tab === t} onClick={() => { setTab(t); setChosen(null); }}>{t}</button>
          ))}
        </div>
        {!list.length && <p className="muted px-2 py-6 text-center text-sm">No messages here.</p>}
        <ul className="space-y-1">
          {list.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => open(c.id)} className={clsx("flex w-full items-center gap-3 rounded-2xl p-3 text-left", active?.id === c.id && "lg:bg-[var(--panel)]")}>
                <span className="well grid h-10 w-10 shrink-0 place-items-center !rounded-full text-xs font-semibold">{initials(c.name)}</span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-semibold">{c.name}{c.starred && <span aria-label="starred"> ★</span>}</span>
                  <span className="muted block truncate">{c.channel} · {lastMessage(c).text}</span>
                </span>
                {c.unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--s8)]" role="img" aria-label="Unread" />}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className={clsx("panel min-h-[480px] min-w-0 flex-col lg:flex lg:min-h-[560px]", onPhoneThread ? "flex" : "hidden")} aria-label="Conversation">
        {active ? (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] p-3 sm:px-5">
              <span className="lg:hidden"><button type="button" className="control" onClick={() => setChosen(null)}>Back</button></span>
              <h2 className="mr-auto font-semibold">{active.name} <span className="muted text-sm font-normal">via {active.channel}</span></h2>
              <span className="flex flex-wrap gap-2">
                <button type="button" className="control" aria-pressed={active.starred} onClick={() => mark(active.id, { starred: !active.starred })}>{active.starred ? "★ Starred" : "☆ Star"}</button>
                <button type="button" className="control" onClick={() => { mark(active.id, { read: false }); setChosen(null); }}>Mark unread</button>
                <button type="button" className="control control-primary" onClick={() => { mark(active.id, { done: !active.done, read: true }); setChosen(null); }}>{active.done ? "Reopen" : "✓ Done"}</button>
              </span>
            </div>
            <ol className="flex-1 space-y-3 p-3 sm:p-5">
              {[...active.messages, ...active.replies.map((r) => ({ ...r, from: "test" as const }))].map((m, i) => (
                <li key={i} className={clsx("w-fit max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px]", m.from === "customer" ? "bg-[var(--well)]" : "ml-auto bg-[var(--tile-1)] text-[#14202a]")}>
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  <p className="mt-1 text-right text-xs opacity-75">{timeAgo(m.at, Math.max(now, m.at))}{m.from === "test" && " · Test only, not sent"}</p>
                </li>
              ))}
            </ol>
            <div className="p-3 sm:px-5 sm:pb-5">
              <div className="mb-3 flex flex-wrap gap-2">
                {QUICK.map((q) => <button key={q} type="button" className="control" onClick={() => setText(q)}>{q}</button>)}
              </div>
              <div className="flex gap-2">
                <input className="control min-w-0 flex-1 !text-base" value={text} maxLength={1000} placeholder={`Reply to ${active.name}`} aria-label={`Reply to ${active.name}`} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) reply(); }} />
                <button type="button" className="control control-primary disabled:opacity-50" disabled={!text.trim()} onClick={reply} aria-label="Send reply"><Icon name="send" /></button>
              </div>
            </div>
          </>
        ) : (
          <p className="muted m-auto p-6 text-sm">Nothing to show.</p>
        )}
      </section>
    </div>
  );
}
