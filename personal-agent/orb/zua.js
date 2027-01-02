// Zua is the factory floor head. It reads the floor and attendance numbers and reports to Jia, who tells the owner.
// Zua decides nothing and changes nothing: every approval goes up to the owner through Jia.
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (s) => `${+s.slice(8, 10)} ${MONTH[+s.slice(5, 7) - 1]}`;
const num = (n) => n.toLocaleString("en-IN");
const many = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
const is = (n) => (n === 1 ? "is" : "are");
const ocns = (list, max = 3) => list.slice(0, max).map((o) => `OCN ${o.ocn}`).join(", ") + (list.length > max ? ` and ${list.length - max} more` : "");

export function report({ floor, people, today }) {
  const noFloor = "I could not read the Floor app.";
  const orders = floor?.orders || [], behind = orders.filter((o) => o.why.length);
  const approvals = (floor?.approvals || []).map((a) => ({ ocn: a.ocn, text: a.what, ...(a.cost && { cost: true, style: a.style, by: a.by }) }));
  const waiting = ["PO", "Sizes", "Delivery date"].map((what) => [what, orders.filter((o) => o.missing.includes(what))]).filter(([, list]) => list.length);

  const crew = !people ? "I could not read the attendance app." : `${people.off ? `${people.off} today. ` : ""}${people.came} of ${people.total} people are in, ${people.late.length} came late.`;
  const m = floor?.today;
  const made = !floor ? noFloor : m.cut + m.sewn + m.packed ? `${num(m.cut)} pieces cut, ${num(m.sewn)} sewn, ${num(m.packed)} packed today.` : "No production is entered today.";
  const late = behind.length ? `${many(behind.length, "order")} ${is(behind.length)} behind: ${ocns(behind)}.` : "No order is behind.";
  const ask = approvals.length ? `${many(approvals.length, "approval")} ${is(approvals.length)} waiting for you.` : "No approval is waiting for you.";

  const dated = orders.filter((o) => o.ship), first = dated.filter((o) => o.ship === dated[0].ship);
  const left = first.length ? Math.round((Date.parse(first[0].ship) - Date.parse(today)) / 864e5) : 0;
  const next = !first.length ? "No delivery date is entered." : `Next delivery: ${ocns(first)} on ${day(first[0].ship)}, ${left < 0 ? `${many(-left, "day")} ago` : left ? `in ${many(left, "day")}` : "today"}.`;

  const detail = approvals.slice(0, 3).map((a) => `${a.text} on OCN ${a.ocn}`).join(", ") + (approvals.length > 3 ? ` and ${approvals.length - 3} more` : "");
  return {
    approvals,
    waiting: waiting.map(([what, list]) => [what, ocns(list, 8)]),
    say: {
      today: floor ? `${crew} ${made} ${late} ${ask}` : `${crew} ${noFloor}`,
      delivery: floor ? `${next} ${late}` : noFloor,
      approve: !floor ? noFloor : approvals.length ? `${ask} ${detail}. Open the Floor app to say yes or no.` : `${ask}${waiting.length ? ` But some orders still wait for ${waiting.map(([what]) => (what === "PO" ? what : what.toLowerCase())).join(", ")}.` : ""}`,
    },
  };
}
