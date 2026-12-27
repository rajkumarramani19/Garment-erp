"use client";

import clsx from "clsx";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ASSISTANT_NAME } from "@/lib/store/config";
import { canSpeak, speak, stopSpeaking } from "@/lib/store/jarvis-ask";
import { JARVIS_PAGES, type JarvisTopic } from "@/lib/store/jarvis-topics";
import { lastMessage } from "@/lib/store/live";
import { profileStore } from "@/lib/store/settings";
import { storeHour } from "@/lib/store/time";
import { Icon } from "./icons";
import { useJarvis } from "./jarvis-chat";
import { useConversations, useLive } from "./live";

const ASK = ["What should I do first?", "How are sales today?", "What should I restock?", "Is any ad losing money?", "Any messages waiting?", "How is Instagram doing?"];
const BRIEFING = ["sales", "orders", "messages", "stock", "ads"];

export function Jarvis({ topics: fromServer }: { topics: JarvisTopic[] }) {
  const { now, visitors } = useLive();
  const { name } = profileStore.use();
  const conversations = useConversations().filter((c) => !c.done);
  const { turns, busy, ask, clear } = useJarvis();
  const [text, setText] = useState("");
  const [voice, setVoice] = useState(false);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let here = true;
    canSpeak().then((can) => { if (here) setVoice(can); });
    return () => { here = false; stopSpeaking(); };
  }, []);
  useEffect(() => { if (turns.length) end.current?.scrollIntoView({ block: "nearest" }); }, [turns.length, busy]);

  const unread = conversations.filter((c) => c.unread);
  const who = unread.map((c) => `${c.name} on ${c.channel}`).join(", ");
  const topics: JarvisTopic[] = [
    ...fromServer,
    {
      id: "messages", href: "/messages",
      brief: unread.length ? `${unread.length} unread ${unread.length === 1 ? "message" : "messages"}` : "No unread messages",
      text: unread.length ? `${unread.length} unread: ${who}.\n\n${unread.map((c) => `${c.name}: "${lastMessage(c).text}"`).join("\n")}` : "No unread messages. You are all caught up.",
    },
    { id: "visitors", href: "/", brief: `${visitors} on your website now`, text: `${visitors} ${visitors === 1 ? "person is" : "people are"} on your website right now.` },
  ];
  const inbox = [
    `${visitors} people on the website right now.`,
    ...conversations.map((c) => `${c.name} (${c.channel}, ${c.unread ? "unread" : "read"}): "${lastMessage(c).text}"${c.replies.length ? " [owner typed a test reply, not sent]" : ""}`),
  ].join("\n");

  const hour = storeHour(now);
  const greeting = `Good ${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}${name ? `, ${name}` : ""}.`;
  const briefing = BRIEFING.flatMap((id) => topics.filter((t) => t.id === id));

  function send(question: string) {
    if (!question.trim() || busy) return;
    setText("");
    void ask(question.trim(), topics, inbox);
  }
  async function read(key: number, words: string) {
    if (speaking === key) { stopSpeaking(); return setSpeaking(null); }
    setSpeaking(key);
    await speak(words).catch(() => {});
    setSpeaking((current) => (current === key ? null : current));
  }
  const listen = (key: number, words: string) =>
    voice && (
      <button type="button" className="control" aria-pressed={speaking === key} onClick={() => read(key, words)}>
        <Icon name="sound" />{speaking === key ? "Stop" : "Listen"}
      </button>
    );

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[360px_1fr]">
      <section className="panel min-w-0 p-4 sm:p-5" aria-label="Briefing">
        <div className="flex items-center gap-4">
          <span className="orb" data-busy={busy} aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{greeting}</h2>
            <p className="muted text-sm">Here is your shop right now.</p>
          </div>
        </div>
        <ul className="mt-4 space-y-2">
          {briefing.map((t) => (
            <li key={t.id}>
              <Link href={t.href} className="well flex min-h-[48px] items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span>{t.brief}</span><span className="muted shrink-0">{JARVIS_PAGES[t.href]} ›</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-3">{listen(-1, `${greeting} ${briefing.map((t) => t.brief).join(". ")}.`)}</div>
      </section>

      <section className="panel flex min-w-0 flex-col p-4 sm:p-5 lg:min-h-[560px]" aria-label={`Chat with ${ASSISTANT_NAME}`}>
        <div className="flex min-h-[44px] items-center justify-between gap-3">
          <h2 className="font-semibold">Ask {ASSISTANT_NAME}</h2>
          {turns.length > 0 && <button type="button" className="control" onClick={() => { stopSpeaking(); setSpeaking(null); clear(); }}>New chat</button>}
        </div>
        <ol className="flex-1 space-y-3 py-3" aria-live="polite">
          {!turns.length && <li className="muted text-sm">Type a question, or touch one below. To talk, use the microphone on your phone&apos;s keyboard.</li>}
          {turns.map((t, i) => (
            <li key={i} className={clsx("w-fit max-w-[90%] rounded-2xl px-4 py-3 text-[15px]", t.from === "you" ? "ml-auto bg-[var(--tile-1)] text-[#14202a]" : "bg-[var(--well)]")}>
              <p className="whitespace-pre-wrap break-words">{t.text}</p>
              {t.from === "jarvis" && (
                <>
                  <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
                    {t.links?.map((href) => <Link key={href} href={href} className="control">Open {JARVIS_PAGES[href]}</Link>)}
                    {listen(i, t.text)}
                  </div>
                  {t.basic && <p className="muted mt-2 text-xs">Quick answer from your dashboard, without AI</p>}
                </>
              )}
            </li>
          ))}
          {busy && <li className="muted w-fit rounded-2xl bg-[var(--well)] px-4 py-3 text-[15px]">Thinking…</li>}
        </ol>
        <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 py-1 lg:flex-wrap">
          {ASK.map((q) => <button key={q} type="button" className="control shrink-0 whitespace-nowrap disabled:opacity-50" disabled={busy} onClick={() => send(q)}>{q}</button>)}
        </div>
        <div className="flex gap-2">
          <input className="control min-w-0 flex-1 !text-base" value={text} maxLength={1000} placeholder="Ask about your shop" aria-label={`Ask ${ASSISTANT_NAME}`} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) send(text); }} />
          <button type="button" className="control control-primary disabled:opacity-50" disabled={busy || !text.trim()} onClick={() => send(text)} aria-label="Send question"><Icon name="send" /></button>
        </div>
        <p className="muted mt-3 text-xs">{ASSISTANT_NAME} can look and advise. It can&apos;t send messages or change anything yet. AI can make mistakes, so check big decisions on the page itself.</p>
        <div ref={end} className="scroll-mb-32" />
      </section>
    </div>
  );
}
