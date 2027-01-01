/**
 * Serves the orb page to its owner only. Cloudflare Access signs the owner in
 * by email; this checks Access's signed token again, so a missing or wrong
 * Access setup shows nobody the page.
 */
import { readAll } from "./data.js";
import { readJira } from "./jira.js";
import { readNews } from "./news.js";
import { connect, done, readMail } from "./outlook.js";
import { push, watch } from "./push.js";
import { readRisk } from "./risk.js";
import { tna } from "./tna.js";
import { speak } from "./voice.js";

const decode = (part) => Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const json = (part) => JSON.parse(new TextDecoder().decode(decode(part)));

export async function isOwner(token, env, fetcher = fetch) {
  if (!token || !env.OWNER_EMAIL || !env.ACCESS_TEAM || !env.ACCESS_AUD) return false;
  try {
    const [head, body, signature] = token.split(".");
    const { kid, alg } = json(head);
    if (alg !== "RS256") return false;
    const issuer = `https://${env.ACCESS_TEAM}.cloudflareaccess.com`;
    const { keys } = await (await fetcher(`${issuer}/cdn-cgi/access/certs`)).json();
    const jwk = keys.find((k) => k.kid === kid);
    if (!jwk) return false;
    const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    const key = await crypto.subtle.importKey("jwk", jwk, algorithm, false, ["verify"]);
    const signed = new TextEncoder().encode(`${head}.${body}`);
    if (!(await crypto.subtle.verify(algorithm, key, decode(signature), signed))) return false;
    const claims = json(body);
    return (
      claims.iss === issuer &&
      [claims.aud].flat().includes(env.ACCESS_AUD) &&
      claims.exp > Date.now() / 1000 &&
      claims.email?.toLowerCase() === env.OWNER_EMAIL.trim().toLowerCase()
    );
  } catch {
    return false;
  }
}

export default {
  async fetch(request, env) {
    if (!(await isOwner(request.headers.get("Cf-Access-Jwt-Assertion"), env))) {
      return new Response("This page is private.", { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    const { pathname } = new URL(request.url);
    const json = async (body) => Response.json(await body, { headers: { "Cache-Control": "no-store" } });
    if (pathname === "/api/data") return json(readAll(env));
    if (pathname === "/api/news") return json(readNews());
    if (pathname === "/api/jira") return json(readJira(env));
    if (pathname === "/api/mail") return readMail(request, env);
    if (pathname === "/api/push") return push(request, env);
    if (pathname === "/api/risk") return json(readRisk(env));
    if (pathname === "/api/tna") return tna(request, env);
    if (pathname === "/api/voice") return speak(request, env);
    if (pathname === "/outlook/connect") return connect(request, env);
    if (pathname === "/outlook/done") return done(request, env);
    const page = await env.ASSETS.fetch(request);
    const response = new Response(page.body, page);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Permissions-Policy", "microphone=(self)");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("X-Robots-Tag", "noindex");
    return response;
  },
  async scheduled(event, env) {
    await watch(env);
  },
};
