import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { getJarvisKnowledge } from "@/lib/store/jarvis";
import { JARVIS_RULES, jarvisFacts } from "@/lib/store/jarvis-topics";
import { createClient } from "@/lib/supabase/server";

const MAX_TURNS = 12;
const MAX_CHARS = 4000;

function readTurns(value: unknown): Anthropic.Beta.BetaMessageParam[] | null {
  if (!Array.isArray(value)) return null;
  const turns = value.slice(-MAX_TURNS).map((t): Anthropic.Beta.BetaMessageParam => ({
    role: t?.from === "you" ? "user" : "assistant",
    content: String(t?.text ?? "").slice(0, MAX_CHARS) || "-",
  }));
  while (turns[0]?.role === "assistant") turns.shift();
  return turns.length && turns[turns.length - 1].role === "user" ? turns : null;
}

/** Jarvis's AI answers. `text` is null when the AI is off or fails, and the page then answers from its own figures. */
export async function POST(request: Request) {
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Please sign in" }, { status: 401 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ error: "Expected JSON" }, { status: 415 });

  const body = await request.json().catch(() => null);
  const messages = readTurns(body?.turns);
  if (!messages) return NextResponse.json({ error: "Ask a question first" }, { status: 400 });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ text: null });

  const { details } = await getJarvisKnowledge(Date.now());
  try {
    const answer = await new Anthropic({ timeout: 50_000, maxRetries: 0 }).beta.messages.create({
      model: "claude-opus-5-6",
      max_tokens: 4000,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: `${JARVIS_RULES}\n\n${jarvisFacts(details, String(body.inbox ?? "").slice(0, MAX_CHARS))}`,
      messages,
    });
    if (answer.stop_reason !== "end_turn") return NextResponse.json({ text: null });
    return NextResponse.json({ text: answer.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("") || null });
  } catch (error) {
    if (!(error instanceof Anthropic.APIError)) throw error;
    console.error("Jarvis could not answer:", error.status, error.name);
    return NextResponse.json({ text: null });
  }
}
