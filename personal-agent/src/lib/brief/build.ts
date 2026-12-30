import { formatCurrency, formatDate, formatNumber } from "@/lib/format";

/**
 * Pure rules that turn ERP rows into the owner's daily brief.
 * No database access here - see load.ts for the queries.
 */

/** How many days ahead the brief looks for shipments and milestones. */
export const LOOKAHEAD_DAYS = 7;
/** An unfinished order shipping within this many days becomes a priority. */
const URGENT_SHIP_DAYS = 3;
const MAX_PRIORITIES = 3;
const MAX_LINES_PER_SECTION = 5;

export interface BriefOrder {
  id: string;
  style_number: string;
  lot_number: string | null;
  customer: string;
  order_qty: number;
  ship_date: string;
}

export interface BriefMilestone {
  order_id: string;
  milestone: string;
  planned_date: string;
  orders: { style_number: string; lot_number: string | null; customer: string };
}

export interface BriefInput {
  /** Factory-local date, YYYY-MM-DD */
  today: string;
  /** Unshipped orders with a ship date up to today + LOOKAHEAD_DAYS */
  shippingOrders: BriefOrder[];
  /** Packing entries for shippingOrders */
  packingEntries: { order_id: string; qty_done: number; qty_rejected: number; qty_rework: number }[];
  /** Incomplete milestones of unshipped orders, planned up to today + LOOKAHEAD_DAYS */
  milestones: BriefMilestone[];
  pendingApprovals: { count: number; oldestEntryDate: string | null };
  yesterdayEntries: { stage: string; qty_done: number; qty_rejected: number; qty_rework: number }[];
  /** contractor_weekly_summary rows for this week and last week */
  contractorWeeks: {
    contractor_name: string;
    stage: string;
    week_start: string;
    approved_qty: number;
    rate_per_piece: number;
    payable_amount: number;
  }[];
}

export interface BriefShipment {
  orderId: string;
  label: string;
  customer: string;
  shipDate: string;
  /** Negative when the ship date has passed */
  daysLeft: number;
  orderQty: number;
  packedQty: number;
}

export interface BriefMilestoneItem {
  orderId: string;
  label: string;
  customer: string;
  milestone: string;
  plannedDate: string;
  daysLate: number;
}

export interface Brief {
  today: string;
  yesterday: string;
  priorities: { text: string; href: string }[];
  shipments: BriefShipment[];
  lateMilestones: BriefMilestoneItem[];
  upcomingMilestones: BriefMilestoneItem[];
  pendingApprovals: { count: number; oldestEntryDate: string | null };
  production: { stage: string; done: number; rejected: number; rework: number }[];
  contractors: {
    thisWeek: number;
    lastWeek: number;
    /** "Contractor (stage)" pairs with approved pieces but no rate set */
    missingRates: string[];
  };
}

/** Today's date where the factory is, not where the server is. */
export function factoryToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Monday of the given date's week, matching Postgres date_trunc('week'). */
export function weekStart(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((day + 6) % 7));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function orderLabel(order: { style_number: string; lot_number: string | null }): string {
  return order.lot_number ? `${order.style_number} / ${order.lot_number}` : order.style_number;
}

export function plural(n: number, word: string): string {
  return `${formatNumber(n)} ${word}${n === 1 ? "" : "s"}`;
}

export function shipmentTiming(daysLeft: number): string {
  if (daysLeft < 0) return `${plural(-daysLeft, "day")} overdue`;
  if (daysLeft === 0) return "ships today";
  if (daysLeft === 1) return "ships tomorrow";
  return `ships in ${daysLeft} days`;
}

export function buildBrief(input: BriefInput): Brief {
  const { today } = input;

  const packed = new Map<string, number>();
  for (const e of input.packingEntries) {
    const good = Math.max(e.qty_done - e.qty_rejected - e.qty_rework, 0);
    packed.set(e.order_id, (packed.get(e.order_id) ?? 0) + good);
  }

  const shipments = input.shippingOrders
    .map((o) => ({
      orderId: o.id,
      label: orderLabel(o),
      customer: o.customer,
      shipDate: o.ship_date,
      daysLeft: daysBetween(today, o.ship_date),
      orderQty: o.order_qty,
      packedQty: packed.get(o.id) ?? 0,
    }))
    .sort((a, b) => a.daysLeft - b.daysLeft);

  // An order already listed under shipments doesn't need its "Ship Date"
  // milestone repeated in the milestone lists.
  const shippingIds = new Set(shipments.map((s) => s.orderId));
  const milestones = input.milestones
    .filter((m) => !(m.milestone === "Ship Date" && shippingIds.has(m.order_id)))
    .map((m) => ({
      orderId: m.order_id,
      label: orderLabel(m.orders),
      customer: m.orders.customer,
      milestone: m.milestone,
      plannedDate: m.planned_date,
      daysLate: daysBetween(m.planned_date, today),
    }))
    .sort((a, b) => b.daysLate - a.daysLate);
  const lateMilestones = milestones.filter((m) => m.daysLate > 0);
  const upcomingMilestones = milestones.filter((m) => m.daysLate <= 0);

  const byStage = new Map<string, Brief["production"][number]>();
  for (const e of input.yesterdayEntries) {
    const row = byStage.get(e.stage) ?? { stage: e.stage, done: 0, rejected: 0, rework: 0 };
    row.done += e.qty_done;
    row.rejected += e.qty_rejected;
    row.rework += e.qty_rework;
    byStage.set(e.stage, row);
  }

  const thisWeekStart = weekStart(today);
  const lastWeekStart = addDays(thisWeekStart, -7);
  const weekTotal = (start: string) =>
    input.contractorWeeks
      .filter((r) => r.week_start === start)
      .reduce((sum, r) => sum + r.payable_amount, 0);
  const missingRates = [
    ...new Set(
      input.contractorWeeks
        .filter((r) => r.approved_qty > 0 && r.rate_per_piece === 0)
        .map((r) => `${r.contractor_name} (${r.stage})`)
    ),
  ];

  const brief: Brief = {
    today,
    yesterday: addDays(today, -1),
    priorities: [],
    shipments,
    lateMilestones,
    upcomingMilestones,
    pendingApprovals: input.pendingApprovals,
    production: [...byStage.values()],
    contractors: {
      thisWeek: weekTotal(thisWeekStart),
      lastWeek: weekTotal(lastWeekStart),
      missingRates,
    },
  };
  brief.priorities = pickPriorities(brief);
  return brief;
}

/** Most urgent first: shipments, then late milestones, approvals, rates. */
function pickPriorities(brief: Brief): Brief["priorities"] {
  const items: Brief["priorities"] = [];
  const mentioned = new Set<string>();

  for (const s of brief.shipments) {
    const short = s.orderQty - s.packedQty;
    if (s.daysLeft >= 0 && (s.daysLeft > URGENT_SHIP_DAYS || short <= 0)) continue;
    const packing =
      short > 0
        ? `${formatNumber(short)} of ${formatNumber(s.orderQty)} pcs not packed`
        : "fully packed, ship it or mark it shipped";
    items.push({
      text: `${s.label} (${s.customer}): ${shipmentTiming(s.daysLeft)}, ${packing}`,
      href: `/orders/${s.orderId}`,
    });
    mentioned.add(s.orderId);
  }

  // One line per order, using its most overdue milestone (list is sorted).
  for (const m of brief.lateMilestones) {
    if (mentioned.has(m.orderId)) continue;
    mentioned.add(m.orderId);
    items.push({
      text: `${m.label} (${m.customer}): ${m.milestone} is ${plural(m.daysLate, "day")} late`,
      href: `/orders/${m.orderId}/tna`,
    });
  }

  if (brief.pendingApprovals.count > 0) {
    items.push({
      text:
        `Approve ${brief.pendingApprovals.count === 1 ? "1 production entry" : `${formatNumber(brief.pendingApprovals.count)} production entries`}` +
        ` (oldest: ${formatDate(brief.pendingApprovals.oldestEntryDate)})`,
      href: "/approvals",
    });
  }

  if (brief.contractors.missingRates.length > 0) {
    items.push({
      text: `Set missing contractor rates: ${brief.contractors.missingRates.join(", ")}`,
      href: "/contractors",
    });
  }

  return items.slice(0, MAX_PRIORITIES);
}

function capped<T>(rows: T[], render: (row: T) => string): string[] {
  const lines = rows.slice(0, MAX_LINES_PER_SECTION).map((r) => `- ${render(r)}`);
  if (rows.length > MAX_LINES_PER_SECTION) lines.push(`- +${rows.length - MAX_LINES_PER_SECTION} more`);
  return lines;
}

/** Full brief as a WhatsApp-style text message. */
export function formatBriefText(brief: Brief): string {
  const sections: string[][] = [[`*Factory brief, ${formatDate(brief.today)}*`]];

  sections.push([
    "*Do first*",
    ...(brief.priorities.length > 0
      ? brief.priorities.map((p, i) => `${i + 1}. ${p.text}`)
      : ["Nothing urgent today."]),
  ]);

  if (brief.shipments.length > 0) {
    sections.push([
      `*Shipments (overdue or next ${LOOKAHEAD_DAYS} days)*`,
      ...capped(
        brief.shipments,
        (s) =>
          `${s.label} (${s.customer}): ${shipmentTiming(s.daysLeft)}, packed ${formatNumber(s.packedQty)}/${formatNumber(s.orderQty)}`
      ),
    ]);
  }
  if (brief.lateMilestones.length > 0) {
    sections.push([
      `*Late milestones: ${brief.lateMilestones.length}*`,
      ...capped(brief.lateMilestones, (m) => `${m.label}: ${m.milestone}, ${plural(m.daysLate, "day")} late`),
    ]);
  }
  if (brief.upcomingMilestones.length > 0) {
    sections.push([
      `*Milestones due in next ${LOOKAHEAD_DAYS} days*`,
      ...capped(brief.upcomingMilestones, (m) => `${m.label}: ${m.milestone}, ${formatDate(m.plannedDate)}`),
    ]);
  }

  sections.push([
    `*Production on ${formatDate(brief.yesterday)}*`,
    ...(brief.production.length > 0
      ? brief.production.map(
          (p) =>
            `- ${p.stage}: ${formatNumber(p.done)} done, ${formatNumber(p.rejected)} rejected, ${formatNumber(p.rework)} rework`
        )
      : ["No entries recorded."]),
  ]);
  sections.push([
    "*Contractor earnings (approved work)*",
    `Last week ${formatCurrency(brief.contractors.lastWeek)}, this week so far ${formatCurrency(brief.contractors.thisWeek)}`,
  ]);
  sections.push([`Pending approvals: ${formatNumber(brief.pendingApprovals.count)}`]);

  return sections.map((lines) => lines.join("\n")).join("\n\n");
}

/**
 * One-line version for a WhatsApp template variable, which may not contain
 * line breaks and must fit Meta's 1,024-character body limit.
 */
export function formatBriefLine(brief: Brief): string {
  const priorities =
    brief.priorities.length > 0
      ? brief.priorities.map((p, i) => `${i + 1}) ${p.text}`).join(" | ")
      : "Nothing urgent today";
  const line =
    `${priorities} | Late milestones: ${brief.lateMilestones.length}` +
    ` | Pending approvals: ${brief.pendingApprovals.count}`;
  const clean = line.replace(/\s+/g, " ");
  return clean.length > 800 ? `${clean.slice(0, 797)}...` : clean;
}
