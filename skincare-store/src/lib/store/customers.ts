import { soldOrders } from "./metrics";
import { DAY_MS } from "./time";
import type { StoreOrder } from "./types";

export const NEW_DAYS = 30;
export const QUIET_DAYS = 90;

export interface CustomerSummary {
  id: string;
  name: string;
  city: string;
  state: string;
  phone: string;
  spent: number;
  first: number;
  last: number;
  /** Newest first; cancelled orders are left out. */
  orders: StoreOrder[];
}

/** `orders` must be oldest first. */
export function summariseCustomers(orders: StoreOrder[]): CustomerSummary[] {
  const byId = new Map<string, CustomerSummary>();
  for (const o of soldOrders(orders)) {
    const c = byId.get(o.customerId);
    const latest = { name: o.customer, city: o.city, state: o.state, phone: o.address.phone, last: o.createdAt };
    if (c) {
      Object.assign(c, latest);
      c.spent += o.total;
      c.orders.unshift(o);
    } else {
      byId.set(o.customerId, { id: o.customerId, ...latest, spent: o.total, first: o.createdAt, orders: [o] });
    }
  }
  return [...byId.values()];
}

export const CUSTOMER_GROUPS = {
  all: "All",
  new: "New",
  returning: "Came back",
  quiet: "Gone quiet",
} as const;
export type CustomerGroup = keyof typeof CUSTOMER_GROUPS;

export const GROUP_NOTES: Record<CustomerGroup, string> = {
  all: "Everyone who ordered in the last 12 months",
  new: `First order in the last ${NEW_DAYS} days`,
  returning: "Ordered two times or more",
  quiet: `No order in the last ${QUIET_DAYS} days`,
};

export function inGroup(c: CustomerSummary, group: CustomerGroup, now: number): boolean {
  if (group === "new") return now - c.first < NEW_DAYS * DAY_MS;
  if (group === "returning") return c.orders.length > 1;
  if (group === "quiet") return now - c.last > QUIET_DAYS * DAY_MS;
  return true;
}

const SORTERS = {
  spent: (a: CustomerSummary, b: CustomerSummary) => b.spent - a.spent,
  recent: (a: CustomerSummary, b: CustomerSummary) => b.last - a.last,
  orders: (a: CustomerSummary, b: CustomerSummary) => b.orders.length - a.orders.length || b.spent - a.spent,
};
export const CUSTOMER_SORTS = { spent: "Spent the most", recent: "Latest order", orders: "Most orders" } as const;
export type CustomerSort = keyof typeof CUSTOMER_SORTS;

export function findCustomers(all: CustomerSummary[], group: CustomerGroup, query: string, sort: CustomerSort, now: number) {
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  return all
    .filter((c) => inGroup(c, group, now))
    .filter((c) => !q || [c.name, c.city, c.state].some((t) => t.toLowerCase().includes(q)) || (digits.length > 3 && c.phone.replace(/\D/g, "").includes(digits)))
    .sort(SORTERS[sort]);
}

export const parseKey = <T extends object>(options: T, value: unknown, fallback: keyof T): keyof T =>
  typeof value === "string" && Object.hasOwn(options, value) ? (value as keyof T) : fallback;
