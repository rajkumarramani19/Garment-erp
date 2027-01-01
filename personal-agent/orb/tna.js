/**
 * New TNAs. Zua finds styles whose fabric program is saved in the Floor app but
 * that have no order in Jira. Jia asks the owner, and only the owner's own tap on
 * "Create in Jira" makes the order and its steps. Nothing here changes the Floor app.
 */
import { readFloor } from "./data.js";
import { ask, calm, readIssues, START } from "./jira.js";

const DAY = 864e5, FULL = 70;
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const add = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
const same = (s) => (s || "").trim().toUpperCase();
const isDate = (s) => /^20\d\d-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s)) && add(s, 0) === s;

// Name, first day, last day, counted from the start of a 70 day order. Taken from the orders already in Jira.
const STEPS = [
  ["YARN PO", 0, 4], ["LAB DIP SENT", 3, 4], ["LAB DIP APPROVED", 3, 10], ["FABRIC - KNITTING", 6, 12], ["SMS SAMPLE", 0, 12],
  ["FABRIC - GREIGE INSPECTION", 12, 14], ["SMS SAMPLE APPROVED", 12, 19], ["FABRIC - DYEING", 14, 20], ["PP SAMPLE SENT", 0, 20],
  ["FABRIC - COMPACTING AND FINISHING", 20, 22], ["FABRIC INHOUSE", 0, 25], ["FABRIC - INSPECTION AND TESTING", 25, 27], ["PP SAMPLE APPROVED", 20, 30],
  ["SIZE SET", 30, 34], ["CUTTING", 34, 35], ["PRINTING OR EMBROIDERY", 35, 40], ["PRINTING OR EMBROIDERY INHOUSE", 40, 45], ["PRODUCTION START", 45, 50],
  ["TESTING SUBMISSION", 50, 55], ["SHIPMENT SAMPLE", 50, 55], ["PRODUCTION END OR CHECKING", 50, 60], ["IRONING AND PACKING", 60, 65],
  ["FINAL INSPECTION", 65, 67], ["GOODS SHIP", 67, 68],
];
const AOP = { "FABRIC - COMPACTING AND FINISHING": [25, 27], "FABRIC INHOUSE": [0, 28], "FABRIC - INSPECTION AND TESTING": [28, 30] };
const AOP_ONLY = ["FABRIC - TUBULAR COMPACTING", "FABRIC - AOP PRINTING"];
const AOP_PRINT = { CUTTING: [36, 37], "PRINTING OR EMBROIDERY": [37, 42], "PRINTING OR EMBROIDERY INHOUSE": [42, 45] };
const EARLY = ["PRODUCTION START", "TESTING SUBMISSION", "SHIPMENT SAMPLE", "PRODUCTION END OR CHECKING", "IRONING AND PACKING"];

/** Every step with its dates. A time shorter than 70 days makes all steps shorter. */
export function steps({ date, ship, printing, aop }) {
  const days = gap(date, ship), k = Math.min(1, days / FULL), from = days > FULL ? add(ship, -FULL) : date;
  const list = STEPS.filter(([n]) => printing || !n.startsWith("PRINTING")).map(([n, a, b]) => {
    if (aop && AOP[n]) [a, b] = AOP[n];
    if (aop && printing && AOP_PRINT[n]) [a, b] = AOP_PRINT[n];
    return !printing && EARLY.includes(n) ? [n, a - 10, b - 10] : [n, a, b];
  });
  if (aop) list.push([AOP_ONLY[0], 20, 21], [AOP_ONLY[1], 21, 25]);
  return list.sort((x, y) => x[2] - y[2] || x[1] - y[1]).map(([name, a, b]) => ({ name, start: add(from, Math.floor(a * k)), due: add(from, Math.floor(b * k)) }));
}

/** Styles whose fabric has started, one entry for each style, with all its OCNs. */
export function started(orders) {
  const styles = new Map();
  for (const o of orders.filter((o) => o.fabric && o.style?.trim() && !o.job)) {
    const s = styles.get(same(o.style)) || { style: o.style.trim(), ocns: [], qty: 0, set: o.set, fabric: o.fabric, date: o.date, ship: "", work: false, nodate: [] };
    if (!o.ship) s.nodate.push(o.ocn);
    else {
      s.ocns.push(o.ocn); s.qty += o.qty; s.work ||= o.work;
      if (!s.ship || o.ship < s.ship) s.ship = o.ship;
      if (o.date && (!s.date || o.date < s.date)) s.date = o.date;
    }
    styles.set(same(o.style), s);
  }
  return [...styles.values()];
}

const orderOf = (i) => (i.fields.summary || "").split(" / ").map((s) => s.trim());
const epics = (issues) => issues.filter((i) => i.fields.issuetype?.hierarchyLevel === 1);
// Each step goes to the person who has the same step in the newest order.
const doer = (issues, name) => issues.findLast((i) => i.fields.issuetype?.hierarchyLevel === 0 && i.fields.assignee && same(i.fields.summary).startsWith(`${name} - `))?.fields.assignee;
const ready = (env) => env.JIRA_TOKEN && env.JIRA_URL && env.JIRA_PROJECT && env.JIA;
const rows = async (env, name) => Object.fromEntries((await env.JIA.prepare("SELECT name, value FROM seen WHERE name LIKE ?1").bind(`${name}:%`).all()).results.map((r) => [r.name.slice(name.length + 1), r.value]));
// While an order is being made, and for ten minutes after, it is not offered again: Jira's search is a little slow to show it.
const HOLD = 600000;

/** What waits for a TNA now. */
export async function open(env) {
  const all = started((await readFloor(env)).orders), nodate = all.flatMap((s) => s.nodate.map((ocn) => ({ ocn, style: s.style }))), dated = all.filter((s) => s.ship && s.date);
  if (!dated.length) return { status: "ok", offers: [], nodate, buyers: [], who: {} };
  const issues = await readIssues(env), list = epics(issues), making = await rows(env, "making"), later = await rows(env, "later");
  return {
    status: "ok", nodate, who: Object.fromEntries([...STEPS.map(([n]) => n), ...AOP_ONLY].map((n) => [n, doer(issues, n)?.displayName || ""])), buyers: [...new Set(list.map((i) => orderOf(i)[1]).filter(Boolean))].slice(0, 6),
    offers: dated.filter((s) => !list.some((i) => same(orderOf(i)[0]) === same(s.style) && !(i.fields.duedate < s.date)) && !(Date.now() - making[same(s.style)] < HOLD)).map(({ nodate, ...s }) => ({
      ...s, days: gap(s.date, s.ship), later: same(s.style) in later,
      plans: s.ship > s.date ? Object.fromEntries([0, 1, 2, 3].map((n) => [n, steps({ ...s, printing: n & 1, aop: n & 2 })])) : null,
    })),
  };
}

const text = (lines) => ({ type: "doc", version: 1, content: [{ type: "paragraph", content: lines.flatMap((t, i) => [...(i ? [{ type: "hardBreak" }] : []), { type: "text", text: t }]) }] });

async function create(env, body) {
  const buyer = String(body.buyer || "").trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 .,&'()-]{0,39}$/.test(buyer)) return { error: "Please give the buyer name." };
  const offer = (await open(env)).offers.find((o) => same(o.style) === same(body.style));
  if (!offer) return { error: "This style already has a TNA in Jira, or it is being made now." };
  const plan = offer.plans?.[(body.printing ? 1 : 0) + (body.aop ? 2 : 0)];
  if (!plan) return { error: "The delivery date is before the order date. Please correct it in the Floor app." };
  for (const s of plan) {
    const mine = body.dates?.[s.name];
    if (!mine) continue;
    if (!Array.isArray(mine) || !mine.every(isDate) || mine[0] > mine[1] || mine[1] > offer.ship) return { error: `Please check the dates of "${calm(s.name)}".` };
    [s.start, s.due] = mine;
  }
  const key = `making:${same(offer.style)}`;
  // Only one request can take this row, so two taps never make two orders.
  const took = await env.JIA.prepare("INSERT INTO seen (name, value) VALUES (?1, ?2) ON CONFLICT (name) DO UPDATE SET value = ?2 WHERE CAST(value AS INTEGER) < ?3 RETURNING name").bind(key, String(Date.now()), Date.now() - HOLD).all();
  if (!took.results.length) return { error: "This TNA is being made now." };
  const release = () => env.JIA.prepare("DELETE FROM seen WHERE name = ?1").bind(key).run();

  let epic;
  const full = `${offer.style} / ${buyer}`, first = plan.reduce((a, s) => (s.start < a ? s.start : a), offer.ship);
  try {
    const issues = await readIssues(env), task = issues.find((i) => i.fields.issuetype?.hierarchyLevel === 0);
    const types = [epics(issues)[0], task].map((i) => i?.fields.issuetype.id);
    if (types.includes(undefined)) throw new Error("no example order in Jira");
    const who = (name) => doer(issues, name)?.accountId;
    const project = { key: env.JIRA_PROJECT }, unit = offer.set ? "sets" : "pieces";
    epic = await ask(env, "issue", { fields: { project, issuetype: { id: types[0] }, summary: full, duedate: offer.ship, [START]: first, description: text([`Buyer: ${buyer}`, `Fabric: ${offer.fabric}`, `Order qty: ${offer.qty.toLocaleString("en-IN")} ${unit}`, `Delivery date: ${offer.ship}`, `OCN: ${offer.ocns.join(", ")}`]) } });
    const step = (name, more) => ({ fields: { project, issuetype: { id: types[1] }, summary: `${name} - ${full}`, ...(who(name) ? { assignee: { accountId: who(name) } } : {}), ...more } });
    const made = await ask(env, "issue/bulk", { issueUpdates: [...plan.map((s) => step(s.name, { parent: { key: epic.key }, duedate: s.due, [START]: s.start, ...(s.name.startsWith("FABRIC") ? { labels: ["fabric"] } : {}) })), step("PPM", {})] });
    const missed = plan.length + 1 - (made.issues?.length || 0);
    return { made: { key: epic.key, name: full, steps: made.issues.length, missed } };
  } catch (error) {
    console.error("tna", error.message);
    // The order exists, so it stays on hold and the owner is told to look: it is never made twice by itself.
    if (epic) return { error: `The order ${epic.key} was made in Jira, but its steps were not. Please tell Claude, and do not make it again.` };
    // With no clear "no" from Jira, the order may have been made, so it stays on hold.
    if (!/^Jira 4\d\d/.test(error.message) && !/^no example/.test(error.message)) return { error: "Jira did not answer in time. Please look in Jira before you try again." };
    await release();
    return { error: /^Jira (401|403)/.test(error.message) ? "Your Jira key may only read. It needs permission to create work items." : "Jira did not accept this order. Nothing was made." };
  }
}

export async function tna(request, env) {
  const reply = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!ready(env)) return reply({ status: "setup" });
  if (request.method === "GET") return reply(await open(env).catch((error) => { console.error("tna", error.message); return { status: "error" }; }));
  if (request.method !== "POST") return reply({}, 405);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return reply({}, 403);
  const body = await request.json().catch(() => null);
  if (!body || typeof body.style !== "string" || body.style.length > 80) return reply({}, 400);
  try {
    if (!body.later) return reply(await create(env, body));
    await env.JIA.prepare("INSERT OR IGNORE INTO seen (name, value) VALUES (?1, '1')").bind(`later:${same(body.style)}`).run();
    return reply({ later: true });
  } catch (error) {
    console.error("tna", error.message);
    return reply({ error: "That did not work. Please try again." });
  }
}
