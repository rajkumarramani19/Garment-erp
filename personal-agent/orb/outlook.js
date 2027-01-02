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

const IST = 198e5, LIST = "$select=id,subject,from,toRecipients,receivedDateTime,isRead,flag,inferenceClassification,bodyPreview,webLink,hasAttachments", ID = /^[\w=+/-]{10,500}$/;
const needs = (m) => m.flag?.flagStatus === "flagged" || (!m.isRead && m.inferenceClassification !== "other");
const name = (x) => x?.emailAddress?.name || x?.emailAddress?.address || "";
const brief = (m) => ({ id: m.id, subject: m.subject || "No subject", from: name(m.from), to: (m.toRecipients || []).map(name).join(", ").slice(0, 200), at: m.receivedDateTime, unread: !m.isRead, need: needs(m), files: !!m.hasAttachments, text: (m.bodyPreview || "").slice(0, 260), link: m.webLink });
// Plain text only: the picture marks and long tracking links that Outlook leaves in it are taken out.
const clean = (x) => (x || "").replace(/\r/g, "").replace(/\[cid:[^\]]*\]/g, "").replace(/<(https?|mailto):[^>]*>/g, "").replace(/[ \t\u00a0]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

// One month of the calendar and the week after it, so the next meeting is known on the last day too. Times are India time.
async function month(graph, m) {
  const a = Date.parse(`${m}-01T00:00Z`) - IST, d = new Date(a + IST), b = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 8) - IST;
  const { value } = await graph(`calendarView?startDateTime=${new Date(a).toISOString()}&endDateTime=${new Date(b).toISOString()}&$top=500&$orderby=start/dateTime&$select=id,subject,start,end,isAllDay,isCancelled,location,attendees,organizer,bodyPreview,webLink,isOnlineMeeting`);
  return value.filter((e) => !e.isCancelled).map((e) => ({
    id: e.id, subject: e.subject || "Meeting", start: e.start.dateTime.slice(0, 16), end: e.end.dateTime.slice(0, 16), all: !!e.isAllDay,
    where: e.location?.displayName || (e.isOnlineMeeting ? "Online" : ""), by: name(e.organizer), people: (e.attendees || []).map(name).filter(Boolean).slice(0, 30), about: clean(e.bodyPreview).slice(0, 400), link: e.webLink,
  }));
}

// Every folder, also folders inside folders. The list stops after 15 questions to Microsoft.
async function folders(graph) {
  const ask = "$top=100&$select=id,displayName,unreadItemCount,totalItemCount,childFolderCount", out = [];
  const known = Promise.all(["inbox", "sentitems", "drafts"].map((k) => graph(`mailFolders/${k}?$select=id`).then((f) => [f.id, k], () => [])));
  let next = [["mailFolders", ""]], left = 15;
  while (next.length && left > 0) {
    const now = next.slice(0, left); left -= now.length;
    const found = await Promise.all(now.map(([path, up]) => graph(`${path}?${ask}`).then((r) => r.value.map((f) => ({ ...f, up })), () => [])));
    next = [];
    for (const f of found.flat()) {
      out.push(f);
      if (f.childFolderCount) next.push([`mailFolders/${encodeURIComponent(f.id)}/childFolders`, f.displayName]);
    }
  }
  const kind = Object.fromEntries(await known), rank = (f) => (f.kind === "inbox" ? 0 : f.kind === "sentitems" ? 2 : f.kind === "drafts" ? 3 : f.total ? 1 : 4);
  return out.map((f) => ({ id: f.id, name: f.displayName, up: f.up, unread: f.unreadItemCount, total: f.totalItemCount, kind: kind[f.id] || "" })).sort((a, b) => rank(a) - rank(b));
}

// /api/mail: the first look. ?folder=&skip= more mails, ?id= one whole mail, ?month=2027-01 one month.
export async function readMail(request, env) {
  const reply = (body, set = []) => { const r = Response.json(body, { headers: { "Cache-Control": "no-store" } }); set.forEach((c) => r.headers.append("Set-Cookie", c)); return r; };
  if (!ready(env)) return reply({ status: "setup" });
  const q = new URL(request.url).searchParams, folder = q.get("folder"), id = q.get("id"), m = q.get("month"), skip = Math.min(5000, Math.max(0, parseInt(q.get("skip")) || 0));
  if ((folder !== null && !ID.test(folder)) || (id !== null && !ID.test(id)) || (m !== null && !/^20\d\d-(0[1-9]|1[0-2])$/.test(m))) return reply({ status: "error" });
  const c = cookies(request), saved = await unseal(Array.from({ length: MAX }, (_, i) => c[`ol${i}`] || "").join(""), env);
  if (!saved) return reply({ status: "connect" });
  const t = await token(env, { grant_type: "refresh_token", refresh_token: saved });
  // Only a sign-in Microsoft no longer accepts is forgotten; a passing fault is not.
  if (!t.access_token) return t.error === "invalid_grant" ? reply({ status: "connect" }, await keep("", env)) : reply({ status: "error" });
  const set = t.refresh_token ? await keep(t.refresh_token, env) : [];
  // Microsoft answers four questions at a time for one mailbox, so three are asked; a "wait" is tried again.
  let busy = 0; const queue = [];
  const graph = async (path) => {
    if (busy >= 3) await new Promise((next) => queue.push(next)); else busy++;
    try {
      for (let i = 0; ; i++) {
        const r = await fetch(`https://graph.microsoft.com/v1.0/me/${path}`, { headers: { Authorization: `Bearer ${t.access_token}`, Prefer: 'outlook.timezone="India Standard Time", outlook.body-content-type="text"' } });
        if (r.ok) return await r.json();
        await r.body?.cancel();
        if (i > 1 || (r.status !== 429 && r.status !== 503)) throw new Error(`Graph ${r.status}`);
        await new Promise((go) => setTimeout(go, Math.min(4, +r.headers.get("Retry-After") || i + 1) * 1000));
      }
    } finally { if (queue.length) queue.shift()(); else busy--; }
  };
  const page = async (f) => { const { value } = await graph(`mailFolders/${f}/messages?$top=25&$skip=${skip}&$orderby=receivedDateTime%20desc&${LIST}`); return { list: value.map(brief), more: value.length === 25 }; };
  try {
    if (id) {
      const x = await graph(`messages/${encodeURIComponent(id)}?$select=id,body,ccRecipients,hasAttachments`);
      const files = x.hasAttachments ? await graph(`messages/${encodeURIComponent(id)}/attachments?$select=name,isInline`).then((r) => r.value.filter((f) => !f.isInline).map((f) => f.name), () => []) : [];
      const body = clean(x.body?.content);
      return reply({ status: "ok", body: body.slice(0, 30000), cut: body.length > 30000, cc: (x.ccRecipients || []).map(name).join(", ").slice(0, 200), files }, set);
    }
    if (m) return reply({ status: "ok", events: await month(graph, m) }, set);
    if (folder) return reply({ status: "ok", ...(await page(encodeURIComponent(folder))) }, set);
    const now = new Date(Date.now() + IST).toISOString(), today = now.slice(0, 10);
    const [inbox, dirs, events] = await Promise.all([page("inbox"), folders(graph), month(graph, today.slice(0, 7))]);
    return reply({
      status: "ok", unread: inbox.list.filter((x) => x.unread).length, inbox, folders: dirs, month: today.slice(0, 7), events,
      mails: inbox.list.filter((x) => x.need),
      meetings: events.filter((e) => e.start.slice(0, 10) <= today && e.end > now.slice(0, 16)).map((e) => ({ subject: e.subject, at: e.all ? "All day" : e.start.slice(11) })),
    }, set);
  } catch (e) { console.error("outlook", e); return reply({ status: "error" }, set); }
}
