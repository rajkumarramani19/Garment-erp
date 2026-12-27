import type { Conversation } from "./live";
import { storeHour } from "./time";

/** Visitors on the website: busier in the evening, moving a little every few seconds. */
export function sampleVisitors(now: number): number {
  const tick = Math.floor(now / 10_000);
  const hour = storeHour(now);
  const busy = hour < 7 ? 6 : hour < 18 ? 20 : 34;
  return Math.max(1, Math.round(busy + 5 * Math.sin(tick / 9) + 3 * Math.sin(tick / 2.3)));
}

const MIN = 60_000;
const BLOCK = 6 * 60 * MIN;

/** Invented customers and questions. Times are fixed within each six-hour block. */
export function sampleConversations(now: number): Conversation[] {
  const base = Math.floor(now / BLOCK) * BLOCK;
  return [
    { id: "m1", name: "Kavya R.", channel: "WhatsApp", unread: true, messages: [
      { from: "customer", text: "Hi! Can I change the delivery address on my order? I moved last week.", at: base - 6 * MIN },
    ] },
    { id: "m2", name: "Arun M.", channel: "Instagram", unread: true, messages: [
      { from: "customer", text: "Is the Hair Growth Serum okay for daily use?", at: base - 48 * MIN },
      { from: "customer", text: "And how long does one bottle last?", at: base - 47 * MIN },
    ] },
    { id: "m3", name: "Sneha P.", channel: "WhatsApp", unread: false, messages: [
      { from: "customer", text: "When will my order be sent?", at: base - 200 * MIN },
      { from: "store", text: "It is packed and goes to the courier today. We will send you the tracking ID.", at: base - 190 * MIN },
      { from: "customer", text: "Thank you!", at: base - 186 * MIN },
    ] },
    { id: "m4", name: "Divya K.", channel: "Instagram", unread: false, messages: [
      { from: "customer", text: "Which sunscreen is better for oily skin?", at: base - 1500 * MIN },
    ] },
  ];
}
