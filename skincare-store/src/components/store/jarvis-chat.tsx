"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { askJarvisAI } from "@/lib/store/jarvis-ask";
import { basicAnswer, readAnswer, type JarvisTopic, type JarvisTurn } from "@/lib/store/jarvis-topics";

interface Chat {
  turns: JarvisTurn[];
  busy: boolean;
  /** Resolves with the answer, or null when a question is already being answered or the chat was cleared. */
  ask: (question: string, topics: JarvisTopic[], inbox: string) => Promise<JarvisTurn | null>;
  clear: () => void;
}
const Context = createContext<Chat | null>(null);

/** Keeps the chat while moving between pages. It is not saved, and is gone after signing out. */
export function JarvisProvider({ children }: { children: React.ReactNode }) {
  const [turns, setTurns] = useState<JarvisTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const running = useRef(0);
  const latest = useRef(0);

  const ask = useCallback<Chat["ask"]>(async (question, topics, inbox) => {
    if (running.current) return null;
    const id = (running.current = ++latest.current);
    const asked: JarvisTurn[] = [...turns, { from: "you", text: question }];
    setTurns(asked);
    setBusy(true);
    const raw = await askJarvisAI(asked, inbox);
    if (running.current !== id) return null;
    const read = raw ? readAnswer(raw) : null;
    const answer = read?.text ? read : basicAnswer(question, topics);
    running.current = 0;
    setTurns([...asked, answer]);
    setBusy(false);
    return answer;
  }, [turns]);

  const clear = useCallback(() => {
    running.current = 0;
    setTurns([]);
    setBusy(false);
  }, []);

  return <Context.Provider value={{ turns, busy, ask, clear }}>{children}</Context.Provider>;
}

export function useJarvis(): Chat {
  const chat = useContext(Context);
  if (!chat) throw new Error("useJarvis needs JarvisProvider");
  return chat;
}
