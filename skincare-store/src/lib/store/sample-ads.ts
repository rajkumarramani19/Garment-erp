import type { AdCampaign, AdDay } from "./ads";
import { random, sampleAdSpend } from "./sample-data";
import { DAY_MS, dayIndex, dayStart } from "./time";

/** Invented campaigns: share of the budget, usual sales per rupee, and how many days ago they started. */
const CAMPAIGNS = [
  { id: "a1", name: "Face Wash reel", platform: "Meta", share: 24, back: 4.3, age: 200 },
  { id: "a2", name: "Hair Serum before and after", platform: "Meta", share: 18, back: 3.2, age: 160 },
  { id: "a3", name: "Sunscreen offer", platform: "Meta", share: 15, back: 1.7, age: 120 },
  { id: "a4", name: "Come back offer", platform: "Meta", share: 7, back: 5.8, age: 180 },
  { id: "a5", name: "Rice Serum launch", platform: "Meta", share: 6, back: 1.4, age: 1 },
  { id: "a6", name: "Search: The Lush Rituals", platform: "Google", share: 8, back: 7.4, age: 200 },
  { id: "a7", name: "Shopping: all products", platform: "Google", share: 14, back: 3.0, age: 190 },
  { id: "a8", name: "Search: face serum", platform: "Google", share: 11, back: 1.1, age: 90 },
] as const;

export const sampleCampaigns = (now: number): AdCampaign[] =>
  CAMPAIGNS.map(({ id, name, platform, age }) => ({ id, name, platform, startedAt: dayStart(dayIndex(now) - age) }));

/** Splits each day's total ad spend between the campaigns running that day, so it adds up to the figure on Home. */
export function sampleAdDays(from: number, to: number, now: number): AdDay[] {
  const today = dayIndex(now);
  const rows: AdDay[] = [];
  for (let day = dayIndex(from); day <= dayIndex(to - 1); day++) {
    const spent = sampleAdSpend(Math.max(from, dayStart(day)), Math.min(to, dayStart(day) + DAY_MS));
    const rnd = random(day + 555_557);
    // every campaign draws its numbers every day, so one starting never changes the others
    const drawn = CAMPAIGNS.map((c) => ({ c, weight: c.share * (0.8 + rnd() * 0.4), luck: 0.65 + rnd() * 0.7, basket: 640 + rnd() * 220 }));
    const running = drawn.filter(({ c }, i) => today - day <= c.age || i < 4);
    const total = running.reduce((sum, r) => sum + r.weight, 0);
    for (const { c, weight, luck, basket } of running) {
      const spend = (spent * weight) / total;
      const sales = spend * c.back * luck;
      rows.push({ campaignId: c.id, day: dayStart(day), spend, sales, orders: sales / basket, clicks: spend / 6.5 });
    }
  }
  return rows;
}
