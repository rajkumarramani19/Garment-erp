// Outlook, read only. The owner signs in with Microsoft once per device. Microsoft's refresh token is kept
// only in that browser, encrypted, in cookies that page scripts cannot read.
const SCOPE = "offline_access User.Read Mail.Read Calendars.Read", FLAGS = "; Path=/; HttpOnly; Secure; SameSite=Lax", SIZE = 3500, MAX = 4;
const b64 = (b) => btoa(Array.from(new Uint8Array(b), (c) => String.fromCharCode(c)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const utf = (s) => new TextEncoder().encode(s), random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const key = async (env) => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", utf(env.COOKIE_KEY)), "AES-GCM", false, ["encrypt", "decrypt"]);
export async function seal(text, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return `${b64(iv)}.${b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(env), utf(text)))}`;
}
export async function unseal(value, env) {
  try {
    const [iv, body] = value.split(".");
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(iv) }, await key(env), bytes(body)));
  } catch { return null; }
}
const cookies = (request) => Object.fromEntries((request.headers.get("Cookie") || "").split(/; */).map((c) => [c.slice(0, c.indexOf("=")), c.slice(c.indexOf("=") + 1)]));
const keep = async (token, env) => {
  const v = token ? await seal(token, env) : "";
  return Array.from({ length: MAX }, (_, i) => { const c = v.slice(i * SIZE, (i + 1) * SIZE); return `ol${i}=${c}; Max-Age=${c ? 7776000 : 0}${FLAGS}`; });
};
const ready = (env) => !!(env.MS_CLIENT_ID && env.MS_CLIENT_SECRET && env.MS_TENANT && env.COOKIE_KEY);
const login = (env, path) => `https://login.microsoftonline.com/${encodeURIComponent(env.MS_TENANT)}/oauth2/v2.0/${path}`;
const token = async (env, fields) => (await fetch(login(env, "token"), { method: "POST", body: new URLSearchParams({ client_id: env.MS_CLIENT_ID, client_secret: env.MS_CLIENT_SECRET, scope: SCOPE, ...fields }) })).json();
const go = (to, set) => { const h = new Headers({ Location: to, "Cache-Control": "no-store" }); set.forEach((c) => h.append("Set-Cookie", c)); return new Response(null, { status: 302, headers: h }); };

export async function connect(request, env) {
  const home = new URL("/", request.url).href;
  if (!ready(env)) return go(home, []);
  const state = random(), verifier = random();
  const q = new URLSearchParams({ client_id: env.MS_CLIENT_ID, response_type: "code", redirect_uri: `${home}outlook/done`, scope: SCOPE, state, code_challenge: b64(await crypto.subtle.digest("SHA-256", utf(verifier))), code_challenge_method: "S256" });
  return go(`${login(env, "authorize")}?${q}`, [`ms=${await seal(`${state} ${verifier}`, env)}; Max-Age=600${FLAGS}`]);
}

export async function done(request, env) {
  const url = new URL(request.url), home = new URL("/", url).href, clear = `ms=; Max-Age=0${FLAGS}`, no = () => go(`${home}?mail=failed`, [clear]);
  const [state, verifier] = (await unseal(cookies(request).ms || "", env))?.split(" ") || [], code = url.searchParams.get("code");
  if (!ready(env) || !code || !state || state !== url.searchParams.get("state")) return no();
  const t = await token(env, { grant_type: "authorization_code", code, redirect_uri: `${home}outlook/done`, code_verifier: verifier });
  if (!t.refresh_token) { console.error("outlook", t.error, t.error_codes); return no(); }
  return go(`${home}?mail=ok`, [clear, ...(await keep(t.refresh_token, env))]);
}

export async function readMail(request, env) {
  const reply = (body, set = []) => { const r = Response.json(body, { headers: { "Cache-Control": "no-store" } }); set.forEach((c) => r.headers.append("Set-Cookie", c)); return r; };
  if (!ready(env)) return reply({ status: "setup" });
  const c = cookies(request), saved = await unseal(Array.from({ length: MAX }, (_, i) => c[`ol${i}`] || "").join(""), env);
  if (!saved) return reply({ status: "connect" });
  const t = await token(env, { grant_type: "refresh_token", refresh_token: saved });
  // Only a sign-in Microsoft no longer accepts is forgotten; a passing fault is not.
  if (!t.access_token) return t.error === "invalid_grant" ? reply({ status: "connect" }, await keep("", env)) : reply({ status: "error" });
  const set = t.refresh_token ? await keep(t.refresh_token, env) : [];
  const graph = async (path) => {
    const r = await fetch(`https://graph.microsoft.com/v1.0/me/${path}`, { headers: { Authorization: `Bearer ${t.access_token}`, Prefer: 'outlook.timezone="India Standard Time"' } });
    if (!r.ok) throw new Error(`Graph ${r.status}`);
    return (await r.json()).value;
  };
  try {
    const now = new Date(), end = new Date(Math.floor((+now + 198e5) / 864e5 + 1) * 864e5 - 198e5);
    const [mails, meetings] = await Promise.all([
      graph("mailFolders/inbox/messages?$top=25&$orderby=receivedDateTime%20desc&$select=subject,from,receivedDateTime,isRead,bodyPreview,webLink,flag,inferenceClassification"),
      graph(`calendarView?startDateTime=${now.toISOString()}&endDateTime=${end.toISOString()}&$top=6&$orderby=start/dateTime&$select=subject,start,isAllDay`),
    ]);
    const need = mails.filter((m) => m.flag?.flagStatus === "flagged" || (!m.isRead && m.inferenceClassification !== "other"));
    return reply({
      status: "ok", unread: mails.filter((m) => !m.isRead).length,
      mails: need.slice(0, 6).map((m) => ({ subject: m.subject || "No subject", from: m.from?.emailAddress?.name || "", at: m.receivedDateTime, text: (m.bodyPreview || "").slice(0, 260), link: m.webLink })),
      meetings: meetings.map((e) => ({ subject: e.subject || "Meeting", at: e.isAllDay ? "All day" : e.start.dateTime.slice(11, 16) })),
    }, set);
  } catch (e) { console.error("outlook", e); return reply({ status: "error" }, set); }
}
