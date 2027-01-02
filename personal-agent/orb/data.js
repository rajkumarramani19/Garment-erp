// Reads the Floor app and the Staff Attendance app. Only SELECTs: nothing in those apps is ever changed.
// Counting follows the Floor app's own rules (its rules.js and behind.js), so both show the same numbers.
import { report } from "./zua.js";

const sum = (a) => (a || []).reduce((t, n) => t + (+n || 0), 0);
const total = (a) => sum((a || []).map((x) => sum(x.q)));
const units = (o) => (o.parts?.length ? o.parts : [o]);
const qty = (o) => o.tq || sum(o.q);
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const back = (o) => sum(o.job.back.map((x) => sum(x.g)));
const gone = (o) => (o.job ? back(o) : sum(o.pk));
// The factory day is always India time.
export const india = (ms = Date.now()) => new Date(ms + 5.5 * 36e5).toISOString();

const ORDER = ["New", "Cutting", "Printing", "Lines", "Packing", "Packed"];
export function stage(o) {
  if (o.job && (o.job.done || back(o) >= qty(o))) return "Packed";
  if (o.tq) return "New";
  if (o.parts?.length && sum(o.pk) < qty(o)) return o.parts.map(stage).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0];
  if (sum(o.pk) >= qty(o)) return "Packed";
  if (sum(o.pk) + sum(o.irn) + sum((o.fin || []).map(sum))) return "Packing";
  if (o.feed?.length) return "Lines";
  if (sum(o.sent) || Object.values(o.lane || {}).some((l) => sum(l.sent))) return "Printing";
  return o.cut?.length ? "Cutting" : "New";
}

const workDays = (o) => [o, ...units(o)].flatMap((u) => [...(u.cut || []), ...(u.feed || []), ...(u.out || [])].map((x) => x.d).concat(Object.keys(u.log || {}))).sort();
function behind(o, today) {
  const why = [], last = workDays(o).at(-1), left = o.ship ? gap(today, o.ship) : null, days = (n) => `${n} day${n === 1 ? "" : "s"}`;
  if (left !== null && left < 0) why.push(`delivery date passed ${days(-left)} ago`);
  else if (left !== null && left <= 7) why.push(`delivery ${left ? `in ${days(left)}` : "today"}, not finished`);
  if (last && gap(last, today) >= 2) why.push(`no floor entry for ${days(gap(last, today))}`);
  const missing = [!o.po && "PO", o.tq && "sizes", !o.ship && "delivery date"].filter(Boolean);
  if (!last && missing.length && o.date && gap(o.date, today) > 14) why.push(`still waiting for ${missing.join(", ")}`);
  return why;
}

const made = (orders, day) => {
  const r = { cut: 0, sewn: 0, packed: 0 }, on = (a) => total((a || []).filter((x) => x.d === day));
  for (const o of orders) {
    for (const u of units(o)) {
      if (o.job?.by !== "cut") r.cut += on(u.cut);
      r.sewn += on(u.out);
    }
    r.packed += +o.log?.[day]?.pk || 0;
  }
  return r;
};

// The parts of the pre-costing that a team has filled in and the owner has not approved yet, with the place of the rate in each line.
// The rates themselves stay in the Floor app.
const costing = (o) => [["f", "fabric", 3], ["p", "production", 2], ["t", "trims", 4]].filter(([k, , rate]) => o.cost?.[k] && !o.cost[k].ok && o.cost[k].R?.some((r) => r[rate] !== ""))
  .map(([k, part]) => ({ ocn: o.ocn, what: `Pre-costing ${part} rates`, cost: true, part, style: o.style || "", by: o.cost[k].pb?.n || "" }));

// How far these units are, in percent: cut, sewn, checked and packed.
const progress = (us) => {
  const need = sum(us.map((u) => sum(u.q))), pct = (f) => (need ? Math.min(100, Math.round((sum(us.map(f)) / need) * 100)) : 0);
  return [["Cut", pct((u) => total(u.cut))], ["Sewn", pct((u) => total(u.out))], ["Checked", pct((u) => sum(u.chk?.[0]))], ["Packed", pct((u) => sum(u.pk))]];
};

export function floor(orders, today) {
  const open = orders.filter((o) => stage(o) !== "Packed");
  const days = orders.flatMap(workDays).filter((d) => d < today).sort();
  const isRunning = (o) => units(o).some((u) => u.cut?.length), running = open.filter(isRunning).flatMap(units);
  return {
    orders: open.map((o) => ({ ocn: o.ocn, style: o.style, stage: stage(o), packing: sum(o.pk) > 0, qty: qty(o), set: !!o.parts?.length, left: Math.max(0, qty(o) - gone(o)), ship: o.ship || "", why: behind(o, today), date: o.date || "", job: !!o.job, work: units(o).some((u) => u.work?.length > 0), fabric: o.fab?.F?.length ? [o.fab.F[0].d || o.fab.F[0].t || "Fabric", o.fab.F[0].gsm && `${o.fab.F[0].gsm} GSM`].filter(Boolean).join(", ") : "", steps: isRunning(o) ? progress(units(o)) : null, missing: [!o.po && "PO", o.tq && "Sizes", !o.ship && "Delivery date"].filter(Boolean) }))
      .sort((a, b) => (a.ship || "9").localeCompare(b.ship || "9")),
    // Changes that the Floor app keeps waiting until the owner says yes or no.
    approvals: orders.flatMap((o) => [["fab", "Fabric"], ["rope", "Rope"]].filter(([k]) => o[k]?.ask).map(([, what]) => ({ ocn: o.ocn, what: `${what} program change` })))
      .concat(orders.flatMap(costing)),
    today: made(orders, today),
    last: days.length ? { day: days.at(-1), ...made(orders, days.at(-1)) } : null,
    progress: running.length ? progress(running) : [],
  };
}

const minutes = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export function people(staff, set, holiday, today, time = "23:59") {
  // Only people whose shift has started can be missing already.
  const due = staff.filter((p) => minutes(p.shift || set.shift_start) + set.grace_minutes < minutes(time));
  const late = staff.filter((p) => p.login && minutes(p.login) > minutes(p.shift || set.shift_start) + set.grace_minutes);
  return {
    total: staff.length, came: staff.filter((p) => p.login).length,
    late: late.map((p) => ({ name: p.name, at: p.login })), absent: staff.filter((p) => !p.login).map((p) => p.name),
    all: staff.map((p) => {
      const min = p.login ? minutes(p.login) - minutes(p.shift || set.shift_start) : 0;
      return { name: p.name, dept: p.dept || "Other", at: p.login || "", min, s: p.login ? (min > set.grace_minutes ? "late" : "in") : due.includes(p) ? "no" : "soon" };
    }),
    due: due.length, missing: due.filter((p) => !p.login).map((p) => p.name),
    off: holiday || (new Date(today).getUTCDay() === set.weekly_off_day ? "Weekly off" : ""),
  };
}

export const readFloor = async (env, today = india().slice(0, 10)) => floor((await env.FLOOR.prepare("SELECT data FROM docs WHERE deleted = 0 AND key LIKE 'o:%'").all()).results.map((r) => JSON.parse(r.data)), today);

export async function readAll(env) {
  const now = india(), today = now.slice(0, 10), out = { at: now.slice(11, 16), today };
  const part = async (key, f) => { try { out[key] = await f(); } catch (e) { console.error(key, e); out[key] = null; } };
  await Promise.all([
    part("floor", () => readFloor(env, today)),
    part("people", async () => {
      const [staff, set, holiday] = await Promise.all([
        env.STAFF.prepare("SELECT e.name, e.department AS dept, e.shift_start AS shift, a.login_time AS login FROM employees e LEFT JOIN attendance a ON a.employee_id = e.id AND a.work_date = ?1 WHERE (e.left_on IS NULL OR e.left_on = '' OR e.left_on >= ?1) AND (e.joined_on IS NULL OR e.joined_on = '' OR e.joined_on <= ?1) ORDER BY e.name").bind(today).all(),
        env.STAFF.prepare("SELECT shift_start, grace_minutes, weekly_off_day FROM settings WHERE id = 1").first(),
        env.STAFF.prepare("SELECT name FROM holidays WHERE holiday_date = ?1").bind(today).first(),
      ]);
      return people(staff.results, set, holiday?.name, today, out.at);
    }),
  ]);
  out.zua = report(out);
  return out;
}
