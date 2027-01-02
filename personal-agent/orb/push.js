/**
 * Alerts on the owner's devices when Zua finds a new correction to approve,
 * also while Jia is closed. Standard Web Push: the text is encrypted for one
 * device, so the push service cannot read it (RFC 8291, signed with RFC 8292).
 */
import { india, readFloor } from "./data.js";
import { readStatuses, whoMoved } from "./jira.js";
import { readRisk } from "./risk.js";
import { open, started } from "./tna.js";

// The only places an alert may be sent to: Apple, Google, Mozilla, Microsoft.
const SERVICES = /^(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
const utf = (text) => new TextEncoder().encode(text);
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const EC = { name: "ECDH", namedCurve: "P-256" };

const derive = async (secret, salt, info, length) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]), length * 8));

export async function seal(text, p256dh, auth) {
  const device = bytes(p256dh), salt = crypto.getRandomValues(new Uint8Array(16));
  const pair = await crypto.subtle.generateKey(EC, true, ["deriveBits"]), mine = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", device, EC, false, []) }, pair.privateKey, 256));
  const secret = await derive(shared, bytes(auth), join(utf("WebPush: info\0"), device, mine), 32);
  const key = await crypto.subtle.importKey("raw", await derive(secret, salt, utf("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const iv = await derive(secret, salt, utf("Content-Encoding: nonce\0"), 12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, join(utf(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), mine, sealed);
}

const publicKey = ({ x, y }) => b64(join(new Uint8Array([4]), bytes(x), bytes(y)));

async function signature(jwk, endpoint, site) {
  const body = `${b64(utf('{"typ":"JWT","alg":"ES256"}'))}.${b64(utf(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: site })))}`;
  const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return `vapid t=${body}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, utf(body)))}, k=${publicKey(jwk)}`;
}

/** Sends one alert. True when the push service took it; a device that is gone is forgotten. */
async function send(env, device, message) {
  try {
    const reply = await fetch(device.endpoint, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(10000),
      headers: { Authorization: await signature(JSON.parse(env.PUSH_KEY), device.endpoint, device.site), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" },
      body: await seal(JSON.stringify(message), device.p256dh, device.auth),
    });
    if (reply.ok) return true;
    console.error("alert refused", reply.status, (await reply.text()).slice(0, 200));
    if (reply.status === 404 || reply.status === 410) await env.JIA.prepare("DELETE FROM devices WHERE endpoint = ?1").bind(device.endpoint).run();
  } catch (error) {
    console.error("alert not sent", error.message);
  }
  return false;
}

export async function push(request, env) {
  const reply = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!env.PUSH_KEY || !env.JIA) return reply({}, 404);
  if (request.method === "GET") return reply({ key: publicKey(JSON.parse(env.PUSH_KEY)) });
  const site = new URL(request.url).origin;
  if (request.headers.get("Origin") !== site) return reply({}, 403);
  let device, test;
  try {
    const body = await request.json(), { endpoint, keys } = body.device;
    test = body.test;
    device = { endpoint, p256dh: keys.p256dh, auth: keys.auth, site };
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.port || !SERVICES.test(url.hostname) || endpoint.length > 1000) throw 0;
    if (bytes(device.p256dh).length !== 65 || bytes(device.auth).length !== 16) throw 0;
  } catch {
    return reply({}, 400);
  }
  if (request.method === "DELETE") {
    await env.JIA.prepare("DELETE FROM devices WHERE endpoint = ?1").bind(device.endpoint).run();
    return reply({ on: false });
  }
  if (request.method !== "POST") return reply({}, 405);
  await env.JIA.prepare("INSERT INTO devices (endpoint, p256dh, auth, site) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (endpoint) DO UPDATE SET p256dh = ?2, auth = ?3, site = ?4").bind(device.endpoint, device.p256dh, device.auth, site).run();
  return reply({ on: true, sent: test ? await send(env, device, { title: "Jia", body: "Alerts work. I will tell you here when Zua has a correction for you.", tag: "test" }) : undefined });
}

/** Runs every minute. A problem with one app does not stop the alerts of the other. */
export async function watch(env) {
  if (!env.PUSH_KEY || !env.JIA) return;
  const devices = (await env.JIA.prepare("SELECT endpoint, p256dh, auth, site FROM devices").all()).results;
  // With nobody to tell, forget the Jira picture, so old changes are not sent later.
  if (!devices.length) return void (await env.JIA.prepare("DELETE FROM seen WHERE name IN ('jira', 'tna')").run());
  for (const check of [corrections, steps, newStyles, morning]) await check(env, devices).catch((error) => console.error("watch", check.name, error.message));
}

/** Tells each device once about each Jira step or order whose status changed. */
async function steps(env, devices) {
  const now = await readStatuses(env);
  if (!now) return;
  const row = (await env.JIA.prepare("SELECT value FROM seen WHERE name = 'jira'").all()).results[0];
  const was = row ? JSON.parse(row.value) : {}, value = JSON.stringify(Object.fromEntries(Object.entries(now).map(([key, s]) => [key, s.status])));
  if (row?.value === value) return;
  const moved = Object.keys(now).filter((key) => was[key] && was[key] !== now[key].status).map((key) => ({ ...now[key], key, from: was[key] }));
  if (moved.length) {
    await Promise.all(moved.slice(0, 4).map(async (s) => { s.who = await whoMoved(env, s.key, s.status); }));
    const [m] = moved, by = (s) => (s.who ? `, by ${s.who}` : ""), of = (s) => (s.order ? `${s.name}, ${s.order}` : s.name);
    const body = moved.length === 1 ? `${of(m)}\n${m.from} to ${m.status}${by(m)}` : `${moved.slice(0, 4).map((s) => `${of(s)}: ${s.from} to ${s.status}${by(s)}`).join("\n")}${moved.length > 4 ? `\nand ${moved.length - 4} more` : ""}`;
    const message = { title: moved.length === 1 ? `Jira: now ${m.status}` : `Jira: ${moved.length} changes`, body, show: "jira", tag: `jira ${moved.map((s) => s.key + s.status).join().slice(0, 200)}` };
    // If no device could be reached, the next minute tries again.
    if (!(await Promise.all(devices.map((d) => send(env, d, message)))).includes(true)) return;
  }
  await env.JIA.prepare("INSERT INTO seen (name, value) VALUES ('jira', ?1) ON CONFLICT (name) DO UPDATE SET value = ?1").bind(value).run();
}

/** Tells once about each style whose fabric has started and that has no TNA in Jira. */
async function newStyles(env, devices) {
  if (!env.JIRA_TOKEN || !env.JIRA_URL || !env.JIRA_PROJECT) return;
  const styles = started((await readFloor(env)).orders).filter((s) => s.ship).map((s) => s.style);
  const row = (await env.JIA.prepare("SELECT value FROM seen WHERE name = 'tna'").all()).results[0], told = row ? JSON.parse(row.value) : [];
  // Jira is asked only when there is a style that was not looked at before.
  if (styles.every((s) => told.includes(s))) return;
  const fresh = (await open(env)).offers.filter((o) => !told.includes(o.style) && !o.later).map((o) => o.style);
  if (fresh.length) {
    const body = `${fresh.slice(0, 3).join(", ")}${fresh.length > 3 ? ` and ${fresh.length - 3} more` : ""}: fabric has started, but there is no TNA in Jira. Shall I make it?`;
    if (!(await Promise.all(devices.map((d) => send(env, d, { title: fresh.length > 1 ? `Zua: ${fresh.length} styles need a TNA` : "Zua: a style needs a TNA", body, show: "tna", tag: `tna ${fresh.join()}`.slice(0, 200) })))).includes(true)) return;
  }
  await env.JIA.prepare("INSERT INTO seen (name, value) VALUES ('tna', ?1) ON CONFLICT (name) DO UPDATE SET value = ?1").bind(JSON.stringify(styles)).run();
}

/** Sends the risk brief once each day at 9:00 India time, or up to noon if it could not go out at 9. */
async function morning(env, devices) {
  const now = india(), today = now.slice(0, 10), time = now.slice(11, 16);
  if (time < "09:00" || time >= "12:00") return;
  if ((await env.JIA.prepare("SELECT value FROM seen WHERE name = 'brief'").all()).results[0]?.value === today) return;
  const risk = await readRisk(env);
  // An app that does not answer gets ten minutes before the brief goes out without it.
  if (risk.unread && time < "09:10") return;
  if (!(await Promise.all(devices.map((d) => send(env, d, { ...risk.alert, show: "risk", tag: `brief ${today}` })))).includes(true)) return;
  await env.JIA.prepare("INSERT INTO seen (name, value) VALUES ('brief', ?1) ON CONFLICT (name) DO UPDATE SET value = ?1").bind(today).run();
}

/** Tells each device once about each new correction, and about each pre-costing that waits for the owner. */
async function corrections(env, devices) {
  const all = (await readFloor(env)).approvals, name = (a) => `${a.what} on OCN ${a.ocn}`, now = all.map(name);
  const told = (await env.JIA.prepare("SELECT what FROM told").all()).results.map((r) => r.what);
  // An answered correction is forgotten, so the same one can be asked again later.
  for (const what of told) if (!now.includes(what)) await env.JIA.prepare("DELETE FROM told WHERE what = ?1").bind(what).run();
  const more = (list, max) => (list.length > max ? list.length - max : 0);
  const costs = all.filter((a) => a.cost && !told.includes(name(a))), fresh = all.filter((a) => !a.cost).map(name).filter((what) => !told.includes(what));
  // If no device could be reached, the next minute tries again.
  const tell = async (message, whats) => {
    const sent = await Promise.all(devices.map((d) => send(env, d, { ...message, tag: whats.join().slice(0, 200) })));
    if (sent.includes(true)) for (const what of whats) await env.JIA.prepare("INSERT OR IGNORE INTO told (what) VALUES (?1)").bind(what).run();
  };
  if (costs.length) {
    const lines = costs.slice(0, 4).map((a) => `OCN ${a.ocn}${a.style ? `, ${a.style}` : ""}: ${a.part} rates${a.by ? `, from ${a.by}` : ""}`);
    await tell({ title: costs.length > 1 ? `Zua: ${costs.length} pre-costings to approve` : "Zua: a pre-costing to approve", body: lines.join("\n") + (more(costs, 4) ? `\nand ${more(costs, 4)} more` : "") }, costs.map(name));
  }
  if (!fresh.length) return;
  const body = `${fresh.slice(0, 3).join(", ")}${more(fresh, 3) ? ` and ${more(fresh, 3)} more` : ""}. Please say yes or no.`;
  await tell({ title: fresh.length > 1 ? `Zua has ${fresh.length} corrections for you` : "Zua has a correction for you", body }, fresh);
}
