/**
 * Turns Jia's words into speech with ElevenLabs. The key stays on the server.
 * Without a key, or when ElevenLabs refuses, the page uses the device's voice.
 */
const ANANYA = "QjrMcVO6KrYslmxMjYat";
const LONGEST = 1000;

const none = (status) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function speak(request, env) {
  // The page asks first whether there is a voice to use.
  if (request.method === "GET") return none(env.ELEVENLABS_API_KEY ? 204 : 404);
  if (request.method !== "POST") return none(405);
  // Only Jia's own page may spend the owner's credits.
  if (request.headers.get("Origin") !== new URL(request.url).origin) return none(403);
  if (!env.ELEVENLABS_API_KEY) return none(404);
  const text = (await request.text()).trim();
  if (!text || text.length > LONGEST) return none(400);
  try {
    const reply = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ANANYA}?output_format=mp3_44100_64`, {
      method: "POST",
      headers: { "xi-api-key": env.ELEVENLABS_API_KEY.trim(), "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: "eleven_flash_v2_5" }),
    });
    if (!reply.ok) {
      console.error("ElevenLabs refused", reply.status, (await reply.text()).slice(0, 300));
      return none(502);
    }
    return new Response(reply.body, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("ElevenLabs did not answer", error.message);
    return none(502);
  }
}
