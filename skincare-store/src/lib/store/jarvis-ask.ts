import type { JarvisTurn } from "./jarvis-topics";

/** The AI's raw answer, or null when it is off or can't be reached. */
export async function askJarvisAI(turns: JarvisTurn[], inbox: string): Promise<string | null> {
  try {
    const response = await fetch("/api/jarvis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inbox, turns: turns.map(({ from, text }) => ({ from, text })) }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) return null;
    const { text } = await response.json();
    return typeof text === "string" && text.trim() ? text : null;
  } catch {
    return null;
  }
}

export const VOICE_LIMIT = 2000;

/** Whether this device can read answers aloud. */
export const canSpeak = async () => "speechSynthesis" in window;

/** Resolves when the words are spoken or stopped. */
export function speak(text: string): Promise<void> {
  speechSynthesis.cancel();
  return new Promise((resolve) => {
    const words = new SpeechSynthesisUtterance(text.slice(0, VOICE_LIMIT));
    if (/[\u0B80-\u0BFF]/.test(text)) words.lang = "ta-IN";
    else words.lang = "en-IN";
    words.onend = words.onerror = () => resolve();
    speechSynthesis.speak(words);
  });
}

export const stopSpeaking = () => speechSynthesis.cancel();
