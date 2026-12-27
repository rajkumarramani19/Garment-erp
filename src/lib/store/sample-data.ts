import { DAY_MS, dayIndex, dayStart } from "./time";
import type { PaymentMethod, StoreOrder, StoreOrderStatus, StoreProduct } from "./types";

/**
 * Invented orders so the pages can be reviewed before Shopify is connected.
 * Each day is generated from its own seed, so figures stay the same on reload.
 */
export const SAMPLE_PRODUCTS: StoreProduct[] = [
  { id: "p1", name: "Classic Cotton Tee", price: 599, cost: 210, kind: "tee", color: "#5b7fb8" },
  { id: "p2", name: "Oversized Hoodie", price: 1499, cost: 620, kind: "hoodie", color: "#7d8a5c" },
  { id: "p3", name: "Linen Summer Shirt", price: 1199, cost: 480, kind: "shirt", color: "#c9a27a" },
  { id: "p4", name: "Printed Midi Dress", price: 1799, cost: 740, kind: "dress", color: "#b8607a" },
  { id: "p5", name: "Relaxed Chinos", price: 1399, cost: 560, kind: "trousers", color: "#a58a68" },
  { id: "p6", name: "Striped Polo Tee", price: 799, cost: 300, kind: "tee", color: "#4f9488" },
  { id: "p7", name: "Denim Overshirt", price: 1699, cost: 710, kind: "shirt", color: "#4a6384" },
  { id: "p8", name: "Everyday Joggers", price: 999, cost: 390, kind: "trousers", color: "#6b6f7a" },
];
const PRODUCT_WEIGHTS = [26, 17, 14, 12, 9, 11, 6, 10];

const PLACES: [city: string, stateId: string, state: string, weight: number][] = [
  ["Mumbai", "mh", "Maharashtra", 13], ["Pune", "mh", "Maharashtra", 7],
  ["Bengaluru", "ka", "Karnataka", 13], ["Chennai", "tn", "Tamil Nadu", 9],
  ["Coimbatore", "tn", "Tamil Nadu", 5], ["Delhi", "dl", "Delhi", 11],
  ["Hyderabad", "tg", "Telangana", 8], ["Ahmedabad", "gj", "Gujarat", 6],
  ["Kolkata", "wb", "West Bengal", 6], ["Lucknow", "up", "Uttar Pradesh", 5],
  ["Kochi", "kl", "Kerala", 4], ["Jaipur", "rj", "Rajasthan", 4],
  ["Gurugram", "hr", "Haryana", 4], ["Indore", "mp", "Madhya Pradesh", 3],
  ["Chandigarh", "ch", "Chandigarh", 2], ["Guwahati", "as", "Assam", 2],
  ["Patna", "br", "Bihar", 2], ["Visakhapatnam", "ap", "Andhra Pradesh", 3],
];
const NAMES = ["Aarav", "Diya", "Kabir", "Meera", "Rohan", "Ananya", "Vikram", "Sana", "Arjun", "Priya", "Nikhil", "Fatima", "Dev", "Isha", "Joel", "Kavya"];
const PAYMENTS: [PaymentMethod, number][] = [["UPI", 46], ["Cash on delivery", 29], ["Cards", 18], ["Wallets", 7]];
const HOUR_WEIGHTS = [3, 2, 1, 1, 1, 1, 2, 3, 5, 6, 7, 8, 9, 8, 7, 6, 7, 8, 10, 13, 15, 14, 10, 6];
const DELIVERY_WEIGHTS = [0, 6, 21, 30, 22, 13, 5, 3]; // index = days

function random(seed: number) {
  let a = Math.imul(seed, 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(weights: number[], r: number): number {
  let left = r * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) {
    left -= weights[i];
    if (left < 0) return i;
  }
  return weights.length - 1;
}

type Draft = Omit<StoreOrder, "status" | "deliveryDays"> & {
  outcome: "ok" | "returned" | "cancelled";
  transitDays: number;
  packDays: number;
};

const FIRST_DAY = dayIndex(Date.UTC(2024, 0, 1));
const cache = new Map<number, Draft[]>();

function draftsForDay(day: number): Draft[] {
  const cached = cache.get(day);
  if (cached) return cached;

  const rnd = random(day);
  const growth = 14 + Math.min(26, Math.max(0, (day - FIRST_DAY) / 42));
  const weekend = [2, 3].includes(day % 7) ? 1.25 : 1; // epoch day 0 was a Thursday, so 2 and 3 are Sat and Sun
  const count = Math.round(growth * weekend * (0.75 + rnd() * 0.5));
  const dailyWeights = PRODUCT_WEIGHTS.map((w) => w * (0.5 + rnd()));

  const drafts: Draft[] = [];
  for (let i = 0; i < count; i++) {
    const place = PLACES[pick(PLACES.map((p) => p[3]), rnd())];
    const lineCount = 1 + pick([68, 24, 8], rnd());
    const lines = new Map<string, { productId: string; qty: number; price: number }>();
    for (let l = 0; l < lineCount; l++) {
      const product = SAMPLE_PRODUCTS[pick(dailyWeights, rnd())];
      const line = lines.get(product.id) ?? { productId: product.id, qty: 0, price: product.price };
      line.qty += rnd() < 0.15 ? 2 : 1;
      lines.set(product.id, line);
    }
    const items = [...lines.values()];
    const fate = rnd();
    const hour = pick(HOUR_WEIGHTS, rnd());
    drafts.push({
      id: `${day}-${i}`,
      number: "",
      createdAt: dayStart(day) + hour * 3_600_000 + Math.floor(rnd() * 3_600_000),
      customer: `${NAMES[Math.floor(rnd() * NAMES.length)]} ${"ABDGKMNPRSTV"[Math.floor(rnd() * 12)]}.`,
      city: place[0],
      stateId: place[1],
      state: place[2],
      lines: items,
      total: items.reduce((sum, line) => sum + line.qty * line.price, 0),
      payment: PAYMENTS[pick(PAYMENTS.map((p) => p[1]), rnd())][0],
      outcome: fate < 0.03 ? "cancelled" : fate < 0.08 ? "returned" : "ok",
      transitDays: pick(DELIVERY_WEIGHTS, rnd()),
      packDays: 0.3 + rnd() * 0.7,
    });
  }
  drafts.sort((a, b) => a.createdAt - b.createdAt);
  drafts.forEach((d, i) => (d.number = `#${1000 + (day - FIRST_DAY) * 60 + i}`));
  cache.set(day, drafts);
  return drafts;
}

function statusAt(d: Draft, now: number): StoreOrderStatus {
  const age = (now - d.createdAt) / DAY_MS;
  if (d.outcome === "cancelled" && age > 0.1) return "Cancelled";
  if (d.outcome === "returned" && age > d.transitDays + 4) return "Returned";
  if (age >= d.transitDays) return "Delivered";
  if (age >= d.packDays) return "In transit";
  if (age >= d.packDays / 2) return "Packed";
  return "New";
}

export function sampleOrders(from: number, to: number, now: number): StoreOrder[] {
  const end = Math.min(to, now + 1);
  const orders: StoreOrder[] = [];
  for (let day = Math.max(dayIndex(from), FIRST_DAY); day <= dayIndex(end - 1); day++) {
    for (const draft of draftsForDay(day)) {
      if (draft.createdAt < from || draft.createdAt >= end) continue;
      const { outcome: _o, transitDays, packDays: _p, ...order } = draft;
      const status = statusAt(draft, now);
      const arrived = status === "Delivered" || status === "Returned";
      orders.push({ ...order, status, deliveryDays: arrived ? transitDays : null });
    }
  }
  return orders;
}

/** Ad spend for a period, prorated within partial days. */
export function sampleAdSpend(from: number, to: number): number {
  let total = 0;
  for (let day = dayIndex(from); day <= dayIndex(to - 1); day++) {
    const start = dayStart(day);
    const share = (Math.min(to, start + DAY_MS) - Math.max(from, start)) / DAY_MS;
    total += share * (5200 + random(day + 999_983)() * 2600);
  }
  return total;
}
