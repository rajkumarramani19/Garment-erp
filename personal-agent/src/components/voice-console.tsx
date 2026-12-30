"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { answerQuestion, type SpokenAnswers } from "@/lib/brief/flow";

const REFRESH_MS = 5 * 60 * 1000;
const RING = 2 * Math.PI * 88;

// The Web Speech recognition API is not in TypeScript's DOM types.
interface Recognition {
  lang: string;
  onresult: (event: { results: { [i: number]: { [i: number]: { transcript: string } } } }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start(): void;
  abort(): void;
}
type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | undefined {
  const w = window as unknown as Record<string, RecognitionClass | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

type Mode = "idle" | "listening" | "speaking";

export function VoiceConsole({
  answers,
  openOrders,
  behind,
}: {
  answers: SpokenAnswers;
  openOrders: number;
  behind: number;
}) {
  const router = useRouter();
  const [now, setNow] = useState<Date | null>(null);
  const [mode, setMode] = useState<Mode>("idle");
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    setNow(new Date());
    const clock = setInterval(() => setNow(new Date()), 1000);
    const refresh = setInterval(() => router.refresh(), REFRESH_MS);
    return () => {
      clearInterval(clock);
      clearInterval(refresh);
    };
  }, [router]);

  useEffect(
    () => () => {
      recognition.current?.abort();
      window.speechSynthesis?.cancel();
    },
    []
  );

  function stop() {
    recognition.current?.abort();
    recognition.current = null;
    utterance.current = null;
    window.speechSynthesis?.cancel();
    setMode("idle");
  }

  function speak(text: string) {
    stop();
    setReply(text);
    if (!window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-IN";
    // Ignore late events from speech that was already replaced.
    u.onend = u.onerror = () => {
      if (utterance.current === u) setMode("idle");
    };
    utterance.current = u;
    setMode("speaking");
    window.speechSynthesis.speak(u);
  }

  function ask(text: string) {
    setQuestion(text);
    speak(answerQuestion(text, answers));
  }

  function listen() {
    stop();
    setQuestion("");
    const Speech = recognitionClass();
    if (!Speech) {
      setReply("This browser can't listen. Use Chrome, Edge or Safari, or tap a question below.");
      return;
    }
    const r = new Speech();
    r.lang = "en-IN";
    r.onresult = (event) => {
      if (recognition.current === r) ask(event.results[0][0].transcript);
    };
    r.onerror = (event) => {
      if (recognition.current !== r) return;
      setReply(
        event.error === "not-allowed"
          ? "Microphone is blocked. Allow it in your browser's site settings."
          : "I didn't catch that. Please try again."
      );
    };
    r.onend = () => {
      if (recognition.current === r) stop();
    };
    recognition.current = r;
    setReply("");
    setMode("listening");
    r.start();
  }

  const onTrack = openOrders > 0 ? (openOrders - behind) / openOrders : 1;

  return (
    <section className="flex flex-col items-center text-center">
      <div className="relative w-full max-w-[300px]">
        <svg viewBox="0 0 220 220" className="w-full" aria-hidden="true">
          <circle cx="110" cy="110" r="104" fill="none" stroke="#22d3ee" strokeOpacity="0.35" strokeDasharray="2 8"
            className="origin-center motion-safe:animate-[spin_60s_linear_infinite]" />
          <circle cx="110" cy="110" r="88" fill="none" stroke={openOrders > 0 ? "#f87171" : "#22d3ee"} strokeOpacity="0.6" strokeWidth="6" />
          <circle cx="110" cy="110" r="88" fill="none" stroke="#22d3ee" strokeWidth="6"
            strokeDasharray={`${RING * onTrack} ${RING}`} transform="rotate(-90 110 110)" />
          <circle cx="110" cy="110" r="72" fill="none" stroke="#22d3ee" strokeOpacity="0.5" strokeDasharray="60 20 10 20"
            className={`origin-center ${mode === "idle" ? "motion-safe:animate-[spin_24s_linear_infinite_reverse]" : "motion-safe:animate-[spin_4s_linear_infinite_reverse]"}`} />
          <circle cx="110" cy="110" r="62" fill="#22d3ee" fillOpacity={mode === "idle" ? 0.06 : 0.18}
            className={mode === "idle" ? "" : "motion-safe:animate-pulse"} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums">
            {now
              ? now.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })
              : "--:--"}
          </span>
          <span className="text-sm text-cyan-200/70">
            {mode === "listening" ? "Listening" : mode === "speaking" ? "Speaking" : "Ready"}
          </span>
        </div>
      </div>
      <p className="mt-2 text-sm">
        {openOrders} open {openOrders === 1 ? "order" : "orders"},{" "}
        <span className={behind > 0 ? "text-red-400" : "text-emerald-300"}>{behind} behind</span>
      </p>

      <div className="mt-4 flex gap-3">
        <button
          type="button"
          onClick={() => {
            setQuestion("");
            speak(answers.briefing);
          }}
          className="rounded-md bg-cyan-400 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-300"
        >
          Brief me
        </button>
        <button
          type="button"
          onClick={mode === "idle" ? listen : stop}
          className="rounded-md border border-cyan-400/50 px-4 py-2 font-medium hover:bg-cyan-400/10"
        >
          {mode === "idle" ? "Ask" : "Stop"}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {["What is late?", "What should I do next?", "Any shipments?", "Production yesterday?"].map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => ask(q)}
            className="rounded-full border border-cyan-400/25 px-3 py-1 text-sm text-cyan-100 hover:bg-cyan-400/10"
          >
            {q}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-4 min-h-[4rem] max-w-sm text-sm">
        {question && <p className="text-cyan-200/70">You asked: {question}</p>}
        {reply && <p className="mt-1">{reply}</p>}
      </div>
    </section>
  );
}
