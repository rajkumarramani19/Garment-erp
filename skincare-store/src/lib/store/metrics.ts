import { isOpen } from "./live";
import { PROMISED_DELIVERY_DAYS } from "./config";
import { DAY_MS, dayIndex, dayStart, formatDay, formatMonth, startOfDay, startOfMonth, storeHour } from "./time";
import { PAYMENT_METHODS, STORE_ORDER_STATUSES, type StoreOrder, type StoreProduct } from "./types";

export const RANGES = {
  "7d": { label: "Last 7 days", days: 7 },
  "30d": { label: "Last 30 days", days: 30 },
  "90d": { label: "Last 90 days", days: 90 },
  "12m": { label: "Last 12 months", days: 365 },
} as const;
export type RangeKey = keyof typeof RANGES;

export function parseRange(value: unknown): RangeKey {
  return typeof value === "string" && Object.hasOwn(RANGES, value) ? (value as RangeKey) : "30d";
}

/** A range ends now and starts at the beginning of its first day; `prev` is the same span just before it. */
export function rangeWindow(range: RangeKey, now: number) {
  const span = (RANGES[range].days - 1) * DAY_MS;
  const from = startOfDay(now) - span;
  const shift = RANGES[range].days * DAY_MS;
  return { from, to: now + 1, prevFrom: from - shift, prevTo: now + 1 - shift };
}

export const between = (orders: StoreOrder[], from: number, to: number) =>
  orders.filter((o) => o.createdAt >= from && o.createdAt < to);

/** Orders that count as sales: everything except cancelled ones. */
export const soldOrders = (orders: StoreOrder[]) => orders.filter((o) => o.status !== "Cancelled");

export const salesTotal = (orders: StoreOrder[]) => soldOrders(orders).reduce((sum, o) => sum + o.total, 0);

export function averageOrderValue(orders: StoreOrder[]): number {
  const count = soldOrders(orders).length;
  return count ? salesTotal(orders) / count : 0;
}

export function productCost(orders: StoreOrder[], products: StoreProduct[]): number {
  const cost = new Map(products.map((p) => [p.id, p.cost]));
  return soldOrders(orders).reduce(
    (sum, o) => sum + o.lines.reduce((s, l) => s + l.qty * (cost.get(l.productId) ?? 0), 0),
    0
  );
}

/** Share of delivered orders that arrived within the promise, or null when none have arrived. */
export function onTimeShare(orders: StoreOrder[]): number | null {
  const arrived = orders.filter((o) => o.deliveryDays !== null);
  if (!arrived.length) return null;
  return arrived.filter((o) => o.deliveryDays! <= PROMISED_DELIVERY_DAYS).length / arrived.length;
}

export function percentChange(current: number, previous: number): number | null {
  return previous > 0 ? ((current - previous) / previous) * 100 : null;
}

export interface BestSeller {
  product: StoreProduct;
  units: number;
  sales: number;
}

export function bestSellers(orders: StoreOrder[], products: StoreProduct[], limit = 5): BestSeller[] {
  const totals = new Map<string, { units: number; sales: number }>();
  for (const order of soldOrders(orders)) {
    for (const line of order.lines) {
      const t = totals.get(line.productId) ?? { units: 0, sales: 0 };
      t.units += line.qty;
      t.sales += line.qty * line.price;
      totals.set(line.productId, t);
    }
  }
  return products
    .flatMap((product) => {
      const t = totals.get(product.id);
      return t ? [{ product, ...t }] : [];
    })
    .sort((a, b) => b.units - a.units || b.sales - a.sales)
    .slice(0, limit);
}

/** One value per day from `from` up to and including the day of `to - 1`. */
export function dailySeries(orders: StoreOrder[], from: number, to: number, measure: (o: StoreOrder[]) => number) {
  const first = dayIndex(from);
  const buckets: StoreOrder[][] = Array.from({ length: dayIndex(to - 1) - first + 1 }, () => []);
  for (const o of orders) buckets[dayIndex(o.createdAt) - first]?.push(o);
  return buckets.map((bucket, i) => ({ label: formatDay(dayStart(first + i)), value: measure(bucket) }));
}

export function monthlySales(orders: StoreOrder[], now: number, months = 12) {
  return Array.from({ length: months }, (_, i) => {
    const from = startOfMonth(now, i - months + 1);
    const to = startOfMonth(now, i - months + 2);
    return { label: formatMonth(from), value: salesTotal(between(orders, from, to)) };
  });
}

/** Squeeze a long series into at most `points` averages, for sparklines. */
export function condense(values: number[], points = 14): number[] {
  if (values.length <= points) return values;
  return Array.from({ length: points }, (_, i) => {
    const slice = values.slice(Math.floor((i * values.length) / points), Math.floor(((i + 1) * values.length) / points));
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });
}

export function ordersByHour(orders: StoreOrder[]): number[] {
  const hours = new Array<number>(24).fill(0);
  for (const o of orders) hours[storeHour(o.createdAt)]++;
  return hours;
}

export function ordersByState(orders: StoreOrder[]) {
  const states = new Map<string, { id: string; name: string; count: number }>();
  for (const o of orders) {
    const s = states.get(o.stateId) ?? { id: o.stateId, name: o.state, count: 0 };
    s.count++;
    states.set(o.stateId, s);
  }
  return [...states.values()].sort((a, b) => b.count - a.count);
}

export const ordersByStatus = (orders: StoreOrder[]) =>
  STORE_ORDER_STATUSES.map((status) => ({ status, count: orders.filter((o) => o.status === status).length }));

export const ordersByPayment = (orders: StoreOrder[]) =>
  PAYMENT_METHODS.map((method) => ({ method, count: orders.filter((o) => o.payment === method).length }));

/** Delivered orders by days taken: 1..6 and "7+". */
export function deliveryDayCounts(orders: StoreOrder[]) {
  const counts = new Array<number>(7).fill(0);
  for (const o of orders) if (o.deliveryDays !== null) counts[Math.min(Math.max(o.deliveryDays, 1), 7) - 1]++;
  return counts.map((count, i) => ({ days: i + 1, count }));
}

/** "Open" covers every order still to be packed or sent. */
export const ORDER_FILTERS = ["Open", ...STORE_ORDER_STATUSES] as const;
export const parseOrderFilter = (value: unknown) => ORDER_FILTERS.find((s) => s === value) ?? "";

export function filterOrders(orders: StoreOrder[], query: string, status: string): StoreOrder[] {
  const q = query.trim().toLowerCase();
  return orders.filter(
    (o) =>
      (!status || (status === "Open" ? isOpen(o) : o.status === status)) &&
      (!q || [o.number, o.customer, o.city, o.state].some((field) => field.toLowerCase().includes(q)))
  );
}
