/**
 * Reads the TNA (time and action) steps from Jira. This file only
 * reads; tna.js makes a new order after the owner's own tap. An order is an epic named "<order> / <buyer>", and its steps
 * are the tasks under it. The late rule is the Floor app's own.
 */
import { india } from "./data.js";

export const START = "customfield_10015"; // Jira's own "Start date"
const FIELDS = `summary,status,issuetype,duedate,parent,assignee,${START}`;
const KEEP = new Set(["PP", "PPM", "SMS", "AOP", "PO", "QC", "TNA", "FOB"]);
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// Steps are typed in capitals, which a voice spells out letter by letter.
export const calm = (name) => { const s = name.trim().split(/\s+/).map((w) => (KEEP.has(w) ? w : w.toLowerCase())).join(" "); return s.charAt(0).toUpperCase() + s.slice(1); };

export async function ask(env, path, body) {
  const user = (env.JIRA_USER || env.OWNER_EMAIL || "").trim(), token = env.JIRA_TOKEN.trim();
  const get = (auth) => fetch(`${env.JIRA_URL}/rest/api/3/${path}`, { ...(body ? { method: "POST", body: JSON.stringify(body) } : {}), headers: { Authorization: auth, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) }, redirect: "manual", signal: AbortSignal.timeout(body ? 25000 : 10000) });
  let reply = await get(`Basic ${btoa(`${user}:${token}`)}`);
  if (reply.status === 401) reply = await get(`Bearer ${token}`);
  if (!reply.ok) throw new Error(`Jira ${reply.status}`);
  return reply.json();
}

export async function readIssues(env) {
  const issues = [];
  let next;
  for (let page = 0; page < 10; page++) {
    const query = new URLSearchParams({ jql: `project = "${env.JIRA_PROJECT}" ORDER BY key ASC`, fields: FIELDS, maxResults: "100" });
    if (next) query.set("nextPageToken", next);
    const body = await ask(env, `search/jql?${query}`);
    issues.push(...body.issues);
    next = body.nextPageToken;
    if (!next || body.isLast) return issues;
  }
  return issues;
}

export function plan(issues, today) {
  const level = (i) => i.fields.issuetype?.hierarchyLevel, name = (i) => (i.fields.summary || "").trim();
  const isDone = (i) => i.fields.status?.statusCategory?.key === "done";
  const orders = issues.filter((i) => level(i) === 1);
  return orders.filter((o) => !isDone(o)).map((o) => {
    const full = name(o), [no, buyer = ""] = full.split(" / ").map((s) => s.trim());
    const steps = issues.filter((i) => level(i) === 0 && (i.fields.parent ? i.fields.parent.key === o.key : name(i).endsWith(` - ${full}`)))
      .map((i) => ({ name: calm(name(i).replace(` - ${full}`, "")), start: i.fields[START] || "", due: i.fields.duedate || "", status: i.fields.status?.name || "", who: i.fields.assignee?.displayName || "", done: isDone(i) }))
      .sort((a, b) => (a.due || "9").localeCompare(b.due || "9"));
    const open = steps.filter((s) => !s.done && s.due);
    return {
      no, buyer, due: o.fields.duedate || "", steps, total: steps.length, done: steps.filter((s) => s.done).length,
      late: open.filter((s) => s.due < today).map((s) => ({ name: s.name, days: gap(s.due, today) })),
      soon: open.filter((s) => s.due >= today && gap(today, s.due) <= 7).map((s) => ({ name: s.name, due: s.due })),
    };
  }).sort((a, b) => (a.due || "9").localeCompare(b.due || "9"));
}

/** Every order and step with its status now, by Jira key. */
export async function readStatuses(env) {
  if (!env.JIRA_TOKEN || !env.JIRA_URL || !env.JIRA_PROJECT) return null;
  const issues = await readIssues(env), out = {};
  const orders = issues.filter((i) => i.fields.issuetype?.hierarchyLevel === 1).map((i) => ({ key: i.key, full: (i.fields.summary || "").trim() }));
  for (const i of issues) {
    const name = (i.fields.summary || "").trim(), own = orders.find((o) => o.key === i.key);
    const order = own || orders.find((o) => name.endsWith(` - ${o.full}`)) || orders.find((o) => o.key === i.fields.parent?.key);
    out[i.key] = { name: own ? "Order" : calm(order ? name.replace(` - ${order.full}`, "") : name), order: order ? order.full.split(" / ")[0].trim() : "", status: i.fields.status?.name || "" };
  }
  return out;
}

/** The name of the person who last moved a step to this status, or "" when Jira does not say. */
export async function whoMoved(env, key, status) {
  try {
    const { changelog } = await ask(env, `issue/${encodeURIComponent(key)}?fields=status&expand=changelog`);
    const moves = changelog.histories.filter((h) => h.items.some((i) => i.field === "status" && i.toString === status));
    return moves.sort((a, b) => Date.parse(b.created) - Date.parse(a.created))[0]?.author?.displayName || "";
  } catch (error) {
    console.error("jira history", error.message);
    return "";
  }
}

let last;
export async function readJira(env) {
  if (!env.JIRA_TOKEN || !env.JIRA_URL || !env.JIRA_PROJECT) return { status: "setup" };
  if (last && Date.now() - last.time < 60000) return last.body;
  try {
    const body = { status: "ok", site: env.JIRA_SITE || "", orders: plan(await readIssues(env), india().slice(0, 10)) };
    last = { time: Date.now(), body };
    return body;
  } catch (error) {
    console.error("jira", error.message);
    return { status: "error" };
  }
}
