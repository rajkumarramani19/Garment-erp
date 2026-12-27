import { formatRupees } from "./format";
import type { ProductResult } from "./products";
import type { TeamMember } from "./team-types";
import { startOfDay } from "./time";
import type { StoreOrder } from "./types";

export interface Conversation {
  id: string;
  name: string;
  channel: "WhatsApp" | "Instagram";
  unread: boolean;
  messages: { from: "customer" | "store"; text: string; at: number }[];
}

export interface Notice {
  id: string;
  kind: "orders" | "waiting" | "messages" | "stock" | "team";
  text: string;
  at: number;
  href: string;
}

/** What the frame around every page shows; refreshed while the app is open. */
export interface LiveData {
  now: number;
  visitors: number;
  openOrders: number;
  conversations: Conversation[];
  notices: Notice[];
  /** The number the signed-in person logs in with. */
  phone: string;
  admin: boolean;
  /** Everyone with a login; empty unless the signed-in person is the admin. */
  team: TeamMember[];
}

export const isOpen = (o: StoreOrder) => o.status === "New" || o.status === "Packed";
export const lastMessage = (c: Conversation) => c.messages[c.messages.length - 1];

const WAIT_HOURS = 12;

/** Newest first. `orders` are recent orders, oldest first. */
export function buildNotices(orders: StoreOrder[], conversations: Conversation[], products: ProductResult[], team: TeamMember[], now: number): Notice[] {
  const notices: Notice[] = orders.filter((o) => o.status === "New").slice(-4).map((o) => ({
    id: o.id, kind: "orders", text: `New order ${o.number} from ${o.customer}, ${formatRupees(o.total)}`, at: o.createdAt, href: "/orders?status=Open#orders",
  }));
  const limit = WAIT_HOURS * 3_600_000;
  const waiting = orders.filter((o) => isOpen(o) && now - o.createdAt > limit);
  if (waiting.length) {
    notices.push({
      id: "waiting", kind: "waiting", at: waiting[waiting.length - 1].createdAt + limit, href: "/shipping",
      text: `${waiting.length} open ${waiting.length === 1 ? "order has" : "orders have"} waited over ${WAIT_HOURS} hours`,
    });
  }
  for (const c of conversations.filter((x) => x.unread)) {
    notices.push({ id: c.id, kind: "messages", text: `${c.name} sent you a message`, at: lastMessage(c).at, href: "/messages" });
  }
  for (const m of team) {
    if (m.askedAt) notices.push({ id: `password-${m.id}`, kind: "team", text: `${m.name || m.phone} needs a new password`, at: m.askedAt, href: "/settings?tab=team" });
  }
  // a daily reminder for as long as it stays that way
  for (const { product, state, daysLeft } of products.filter((p) => p.state === "low" || p.state === "out")) {
    const text = state === "out" ? `${product.name} is out of stock` : `${product.name} is running low, about ${daysLeft} days left`;
    notices.push({ id: product.id, kind: "stock", text, at: startOfDay(now), href: `/products?show=${state}` });
  }
  return notices.sort((a, b) => b.at - a.at);
}

export function timeAgo(at: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  const days = Math.floor(minutes / 1440);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}
