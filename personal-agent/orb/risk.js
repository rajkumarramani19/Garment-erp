/**
 * The morning brief: what could go wrong today, worst first. It only reads.
 * Red: delivery date passed, a step 7 or more days late, or delivery within 7 days
 * with steps still open. Orange: anything else that is late. Green: on time.
 */
import { readAll } from "./data.js";
import { readJira } from "./jira.js";

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (s) => `${+s.slice(8, 10)} ${MONTH[+s.slice(5, 7) - 1]}`;
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const many = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
const RANK = { red: 0, orange: 1, green: 2 };

export function brief({ jira, floor, people, today }) {
  const planned = jira?.status === "ok" ? jira.orders : null;
  const orders = (planned || []).map((o) => {
    const left = o.due ? gap(today, o.due) : null, open = o.total - o.done, worst = [...o.late].sort((a, b) => b.days - a.days)[0];
    const level = open && ((left !== null && left <= 7) || worst?.days >= 7) ? "red" : worst ? "orange" : "green";
    const who = worst && o.steps.find((s) => s.name === worst.name && !s.done)?.who;
    const why = worst ? `${worst.name} is ${many(worst.days, "day")} late${who ? `, ${who}` : ""}` : "On time";
    const when = left === null ? "no delivery date" : left < 0 ? `delivery date passed ${many(-left, "day")} ago` : left ? `${many(left, "day")} to delivery` : "delivery is today";
    return { no: o.no, jira: true, level, why, when, slip: worst?.days || 0, left: left ?? 999 };
  });
  for (const o of floor?.orders || []) {
    if (!o.why.length) continue;
    const left = o.ship ? gap(today, o.ship) : 999;
    orders.push({ no: `OCN ${o.ocn}`, jira: false, level: left <= 7 ? "red" : "orange", why: o.why.join(", "), when: "Floor app", slip: 0, left });
  }
  orders.sort((a, b) => RANK[a.level] - RANK[b.level] || b.slip - a.slip || a.left - b.left);

  const steps = (planned || []).flatMap((o) => o.steps.filter((s) => !s.done && s.due).map((s) => ({ no: o.no, name: s.name, who: s.who, status: s.status, due: s.due, days: gap(s.due, today) })));
  const late = steps.filter((s) => s.days > 0).sort((a, b) => b.days - a.days);
  const next = steps.filter((s) => s.days <= 0 && s.days >= -2 && !/progress/i.test(s.status)).sort((a, b) => a.due.localeCompare(b.due));
  const crew = people && { came: people.came, total: people.total, due: people.due, missing: people.missing, off: people.off, level: people.off || !people.missing.length ? "green" : people.missing.length >= people.total / 5 ? "red" : "orange" };

  const red = orders.filter((o) => o.level === "red"), orange = orders.filter((o) => o.level === "orange");
  const missing = [!planned && "Jira", !floor && "the Floor app", !people && "attendance"].filter(Boolean);
  const unread = missing.length ? `I could not read ${missing.join(" and ")}.` : "";
  const count = red.length || orange.length ? [red.length && `${many(red.length, "order")} in red`, orange.length && `${red.length ? orange.length : many(orange.length, "order")} in orange`].filter(Boolean).join(", ") : planned || floor ? "no order at risk" : "orders not read";
  const crowd = crew ? (crew.off ? `${crew.off} today` : !crew.due ? "No shift has started yet" : crew.missing.length ? `${crew.missing.length} of ${many(crew.due, "person").replace("persons", "people")} due by now not in` : `All ${crew.due} due by now are in`) : "";
  const top = red[0] || orange[0];
  return {
    status: "ok", today, orders, late, next, crew, unread,
    say: [`${count[0].toUpperCase()}${count.slice(1)}.`, top && `First, ${top.no}: ${top.why}.`, next.length && `${many(next.length, "step")} due by ${day(new Date(Date.parse(today) + 2 * 864e5).toISOString())} ${next.length === 1 ? "is" : "are"} not started.`, crowd && `${crowd}.`, unread].filter(Boolean).join(" "),
    alert: {
      title: `Morning brief: ${count}`,
      body: [...[...red, ...orange].slice(0, 3).map((o) => `${o.level === "red" ? "Red" : "Orange"}: ${o.no}, ${o.why}`), red.length + orange.length > 3 && `and ${red.length + orange.length - 3} more`, next.length && `Not started, due in 2 days: ${many(next.length, "step")}`, crowd, unread].filter(Boolean).join("\n") || "All is on time.",
    },
  };
}

export async function readRisk(env) {
  const [data, jira] = await Promise.all([readAll(env), readJira(env)]);
  return brief({ jira, floor: data.floor, people: data.people, today: data.today });
}
