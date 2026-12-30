import { PRODUCTION_STAGES, TNA_MILESTONES } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import { daysBetween, orderLabel, plural, shipmentTiming, type Brief } from "./build";

/**
 * Pure rules for the command center: where each open order is stuck, what
 * moves it to the next process, and the day's plan built from that.
 */

/** An order in production with no entry for this many days counts as lagging. */
const IDLE_DAYS = 3;
const MAX_PLAN_ITEMS = 6;

export interface FlowInput {
  today: string;
  orders: {
    id: string;
    style_number: string;
    lot_number: string | null;
    customer: string;
    order_qty: number;
    ship_date: string | null;
  }[];
  /** All stage entries of those orders */
  entries: {
    order_id: string;
    stage: string;
    entry_date: string;
    qty_done: number;
    qty_rejected: number;
    qty_rework: number;
  }[];
  /** Incomplete milestones of those orders */
  openMilestones: { order_id: string; milestone: string; planned_date: string | null }[];
}

export interface OrderFlow {
  orderId: string;
  label: string;
  customer: string;
  /** Stage or milestone the order is waiting on */
  current: string;
  /** What to do to move it on */
  nextStep: string;
  /** Why it is behind; empty when it is on track */
  lagReasons: string[];
  shipDate: string | null;
  /** Share of the order finished per stage, 0 to 1; null when the stage has no entries */
  stages: { stage: string; progress: number | null }[];
}

export function buildOrderFlow(input: FlowInput): OrderFlow[] {
  const flows = input.orders.map((order): OrderFlow => {
    const entries = input.entries.filter((e) => e.order_id === order.id);
    const totals = PRODUCTION_STAGES.map((stage) => {
      const rows = entries.filter((e) => e.stage === stage);
      const done = rows.reduce((sum, e) => sum + e.qty_done, 0);
      const rejected = rows.reduce((sum, e) => sum + e.qty_rejected, 0);
      const rework = rows.reduce((sum, e) => sum + e.qty_rework, 0);
      return { stage, hasEntries: rows.length > 0, processed: done - rework, good: done - rejected - rework };
    });
    const lastActive = totals.reduce((last, t, i) => (t.hasEntries ? i : last), -1);

    const milestones = input.openMilestones
      .filter((m) => m.order_id === order.id)
      .sort(
        (a, b) =>
          (TNA_MILESTONES as readonly string[]).indexOf(a.milestone) -
          (TNA_MILESTONES as readonly string[]).indexOf(b.milestone)
      );

    let current: string;
    let nextStep: string;
    if (lastActive === -1) {
      const next = milestones[0]?.milestone;
      const beforeCutting = next === "Fabric Booking" || next === "Fabric In-house";
      current = beforeCutting ? next : "Cutting";
      nextStep = beforeCutting
        ? `Complete ${next}, then start Cutting`
        : `Start Cutting (${formatNumber(order.order_qty)} pcs)`;
    } else {
      // Pieces expected at each stage: the order quantity, less earlier rejects.
      let expected = order.order_qty;
      let stuckAt = -1;
      let remaining = 0;
      for (let i = 0; i < totals.length; i++) {
        const t = totals[i];
        // Printing is optional, and a stage nobody recorded is treated as
        // passed once a later stage has entries.
        if (!t.hasEntries && (t.stage === "Printing" || i < lastActive)) continue;
        if (t.processed < expected) {
          stuckAt = i;
          remaining = expected - t.processed;
          break;
        }
        expected = Math.min(expected, Math.max(t.good, 0));
      }
      if (stuckAt === -1) {
        current = "Ready to ship";
        nextStep = "Packing is complete. Ship it and mark the order shipped";
      } else {
        const t = totals[stuckAt];
        const following = PRODUCTION_STAGES.slice(stuckAt + 1).find(
          (s) => s !== "Printing" || totals[PRODUCTION_STAGES.indexOf(s)].hasEntries
        );
        current = t.stage;
        nextStep =
          `${t.hasEntries ? "Finish" : "Start"} ${t.stage}: ${formatNumber(remaining)} pcs left, ` +
          (following ? `then ${following}` : "then ship");
      }
    }

    const lagReasons: string[] = [];
    if (order.ship_date && order.ship_date < input.today) {
      lagReasons.push(shipmentTiming(daysBetween(input.today, order.ship_date)));
    }
    const late = milestones
      .filter((m) => m.planned_date && m.planned_date < input.today && m.milestone !== "Ship Date")
      .sort((a, b) => a.planned_date!.localeCompare(b.planned_date!))[0];
    if (late) {
      lagReasons.push(`${late.milestone} ${plural(daysBetween(late.planned_date!, input.today), "day")} late`);
    }
    if (lastActive !== -1 && current !== "Ready to ship") {
      const lastEntry = entries.reduce((max, e) => (e.entry_date > max ? e.entry_date : max), "");
      const idle = daysBetween(lastEntry, input.today);
      if (idle >= IDLE_DAYS) lagReasons.push(`no production entry for ${plural(idle, "day")}`);
    }

    return {
      orderId: order.id,
      label: orderLabel(order),
      customer: order.customer,
      current,
      nextStep,
      lagReasons,
      shipDate: order.ship_date,
      stages: totals.map((t) => ({
        stage: t.stage,
        progress: t.hasEntries ? Math.min(Math.max(t.good / order.order_qty, 0), 1) : null,
      })),
    };
  });

  const shipKey = (f: OrderFlow) => f.shipDate ?? "9999-12-31";
  return flows.sort(
    (a, b) =>
      Number(b.lagReasons.length > 0) - Number(a.lagReasons.length > 0) ||
      shipKey(a).localeCompare(shipKey(b))
  );
}

export interface PlanItem {
  title: string;
  detail: string;
  href: string;
}

/** The day's plan: lagging orders, near shipments, approvals, then rates. */
export function buildPlan(brief: Brief, flows: OrderFlow[]): PlanItem[] {
  const shippingSoon = new Map(brief.shipments.map((s) => [s.orderId, shipmentTiming(s.daysLeft)]));
  const orderItems = flows
    .filter((f) => f.lagReasons.length > 0 || shippingSoon.has(f.orderId))
    .map((f) => ({
      title: `${f.label}: ${f.nextStep}`,
      detail: [f.customer, ...(f.lagReasons.length > 0 ? f.lagReasons : [shippingSoon.get(f.orderId)!])].join(" · "),
      href: `/orders/${f.orderId}`,
    }));

  const officeItems: PlanItem[] = [];
  if (brief.pendingApprovals.count > 0) {
    officeItems.push({
      title: `Approve production entries: ${formatNumber(brief.pendingApprovals.count)} waiting`,
      detail: "Contractors are paid only for approved work",
      href: "/approvals",
    });
  }
  if (brief.contractors.missingRates.length > 0) {
    officeItems.push({
      title: "Set missing contractor rates",
      detail: brief.contractors.missingRates.join(", "),
      href: "/contractors",
    });
  }
  // Keep room for office work so many late orders can't push it out of view.
  return [...orderItems.slice(0, MAX_PLAN_ITEMS - officeItems.length), ...officeItems];
}

export interface SpokenAnswers {
  briefing: string;
  late: string;
  next: string;
  approvals: string;
  production: string;
  shipments: string;
  contractors: string;
  orders: { names: string[]; answer: string }[];
}

const MAX_SPOKEN = 3;

function list(items: string[], total = items.length): string {
  const more = total - Math.min(items.length, MAX_SPOKEN);
  return items.slice(0, MAX_SPOKEN).join(". ") + (more > 0 ? `. And ${more} more on screen` : "") + ".";
}

/** Every answer the command center can speak, worked out from the same data it shows. */
export function buildSpokenAnswers(brief: Brief, flows: OrderFlow[], plan: PlanItem[]): SpokenAnswers {
  const lagging = flows.filter((f) => f.lagReasons.length > 0);
  const say = (text: string) => text.replace(/\bpcs\b/g, "pieces").replace(/ \/ /g, ", lot ");
  const count = brief.pendingApprovals.count;

  const late =
    lagging.length > 0
      ? `${plural(lagging.length, "order")} behind. ${list(lagging.map((f) => `${f.label}: ${f.lagReasons.join(", ")}`))}`
      : "No order is behind.";
  const next = plan.length > 0 ? `Here is the plan. ${list(plan.map((p) => p.title))}` : "Nothing needs you right now.";
  const approvals =
    count > 0 ? `${formatNumber(count)} production ${count === 1 ? "entry" : "entries"} waiting for approval.` : "No approvals are waiting.";
  const production =
    brief.production.length > 0
      ? `Yesterday: ${brief.production
          .map((p) => `${p.stage}, ${formatNumber(p.done)} done, ${formatNumber(p.rejected)} rejected`)
          .join(". ")}.`
      : "No production was entered for yesterday.";
  const shipments =
    brief.shipments.length > 0
      ? list(
          brief.shipments.map(
            (s) => `${s.label} ${shipmentTiming(s.daysLeft)}, ${formatNumber(s.packedQty)} of ${formatNumber(s.orderQty)} packed`
          )
        )
      : "No shipments are overdue or due in the next 7 days.";
  const contractors =
    `Contractors earned ${formatNumber(brief.contractors.lastWeek)} rupees last week` +
    ` and ${formatNumber(brief.contractors.thisWeek)} rupees so far this week, on approved work.`;

  return {
    briefing: say(`You have ${plural(flows.length, "open order")}. ${late} ${next} ${approvals}`),
    late: say(late),
    next: say(next),
    approvals: say(approvals),
    production: say(production),
    shipments: say(shipments),
    contractors: say(contractors),
    orders: flows.map((f) => ({
      names: [f.label.split(" / ")[0], f.customer],
      answer: say(
        `${f.label} for ${f.customer} is at ${f.current}. ${f.nextStep}.` +
          (f.lagReasons.length > 0 ? ` It is behind: ${f.lagReasons.join(", ")}.` : " It is on track.")
      ),
    })),
  };
}

/** Matches a spoken question to one of the prepared answers. */
export function answerQuestion(question: string, answers: SpokenAnswers): string {
  // Speech recognition writes "POLO-1" as "polo 1", so compare letters and digits only.
  const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const q = squash(question);
  for (const nameIndex of [0, 1]) {
    // Longest first, so "POLO-12" is not answered with "POLO-1".
    const names = answers.orders
      .map((o) => squash(o.names[nameIndex]))
      .filter((n) => n.length > 1 && q.includes(n))
      .sort((a, b) => b.length - a.length);
    if (names.length > 0) {
      return answers.orders
        .filter((o) => squash(o.names[nameIndex]) === names[0])
        .slice(0, MAX_SPOKEN)
        .map((o) => o.answer)
        .join(" ");
    }
  }
  const words = question.toLowerCase();
  if (/approv/.test(words)) return answers.approvals;
  if (/ship|dispatch|deliver/.test(words)) return answers.shipments;
  if (/contractor|paid|payment|earn/.test(words)) return answers.contractors;
  if (/yesterday|production|reject|rework/.test(words)) return answers.production;
  if (/late|lag|behind|delay|stuck|risk/.test(words)) return answers.late;
  if (/next|plan|today|do first|should i/.test(words)) return answers.next;
  if (/brief|morning|hello|status|update|report/.test(words)) return answers.briefing;
  return "I can't answer that yet. Ask about an order, late orders, today's plan, shipments, production, approvals or contractors.";
}
