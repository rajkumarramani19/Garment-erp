import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import {
  LOOKAHEAD_DAYS,
  addDays,
  buildBrief,
  factoryToday,
  weekStart,
  type Brief,
  type BriefMilestone,
  type BriefOrder,
} from "./build";
import { buildOrderFlow, type OrderFlow } from "./flow";

/**
 * Reads everything the brief needs. Throws on any query error so a database
 * problem can never look like "nothing urgent today".
 */
export async function loadBrief(supabase: SupabaseClient<Database>): Promise<Brief> {
  const today = factoryToday();
  const horizon = addDays(today, LOOKAHEAD_DAYS);

  const [orders, milestones, pending, yesterday, weeks] = await Promise.all([
    supabase
      .from("orders")
      .select("id, style_number, lot_number, customer, order_qty, ship_date")
      .neq("status", "Shipped")
      .lte("ship_date", horizon)
      .order("ship_date", { ascending: true }),
    supabase
      .from("tna_milestones")
      .select("order_id, milestone, planned_date, orders!inner(style_number, lot_number, customer)")
      .is("actual_date", null)
      .lte("planned_date", horizon)
      .neq("orders.status", "Shipped")
      .order("planned_date", { ascending: true }),
    supabase
      .from("stage_entries")
      .select("entry_date", { count: "exact" })
      .eq("approval_status", "pending")
      .order("entry_date", { ascending: true })
      .limit(1),
    supabase
      .from("stage_entries")
      .select("stage, qty_done, qty_rejected, qty_rework")
      .eq("entry_date", addDays(today, -1)),
    supabase
      .from("contractor_weekly_summary")
      .select("contractor_name, stage, week_start, approved_qty, rate_per_piece, payable_amount")
      .gte("week_start", addDays(weekStart(today), -7)),
  ]);

  for (const { error } of [orders, milestones, pending, yesterday, weeks]) {
    if (error) throw new Error(`Could not load the daily brief: ${error.message}`);
  }

  const shippingOrders = (orders.data ?? []) as BriefOrder[];
  const packing =
    shippingOrders.length > 0
      ? await supabase
          .from("stage_entries")
          .select("order_id, qty_done, qty_rejected, qty_rework")
          .eq("stage", "Packing")
          .in("order_id", shippingOrders.map((o) => o.id))
      : { data: [], error: null };
  if (packing.error) throw new Error(`Could not load the daily brief: ${packing.error.message}`);

  return buildBrief({
    today,
    shippingOrders,
    packingEntries: packing.data ?? [],
    milestones: (milestones.data ?? []) as unknown as BriefMilestone[],
    pendingApprovals: {
      count: pending.count ?? 0,
      oldestEntryDate: pending.data?.[0]?.entry_date ?? null,
    },
    yesterdayEntries: yesterday.data ?? [],
    contractorWeeks: weeks.data ?? [],
  });
}

const PAGE_SIZE = 1000;

/** Supabase returns at most 1,000 rows per request, so read page by page. */
async function readAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw new Error(`Could not load order progress: ${error.message}`);
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return rows;
  }
}

/** Where every unshipped order stands. Throws on any query error. */
export async function loadOrderFlow(supabase: SupabaseClient<Database>): Promise<OrderFlow[]> {
  type Input = Parameters<typeof buildOrderFlow>[0];
  const [orders, entries, openMilestones] = await Promise.all([
    readAll<Input["orders"][number]>((from, to) =>
      supabase
        .from("orders")
        .select("id, style_number, lot_number, customer, order_qty, ship_date")
        .neq("status", "Shipped")
        .order("id")
        .range(from, to)
    ),
    readAll<Input["entries"][number]>((from, to) =>
      supabase
        .from("stage_entries")
        .select("order_id, stage, entry_date, qty_done, qty_rejected, qty_rework, orders!inner(status)")
        .neq("orders.status", "Shipped")
        .order("id")
        .range(from, to)
    ),
    readAll<Input["openMilestones"][number]>((from, to) =>
      supabase
        .from("tna_milestones")
        .select("order_id, milestone, planned_date, orders!inner(status)")
        .is("actual_date", null)
        .neq("orders.status", "Shipped")
        .order("id")
        .range(from, to)
    ),
  ]);
  return buildOrderFlow({ today: factoryToday(), orders, entries, openMilestones });
}
