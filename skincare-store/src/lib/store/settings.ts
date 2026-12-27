"use client";

import { COURIER, LABEL_HEADING, LABEL_SENDER } from "./config";
import { createDeviceStore } from "./device-store";

export const DEFAULT_SHIPPING = {
  courier: COURIER.name,
  trackUrl: COURIER.trackUrl as string,
  sender: LABEL_SENDER as string,
  heading: LABEL_HEADING as string,
};
export type ShippingSettings = typeof DEFAULT_SHIPPING;

/** A message for the person when something is wrong, otherwise null. */
export function shippingError(s: ShippingSettings): string | null {
  if (!s.courier.trim()) return "Enter your courier's name.";
  if (!s.sender.trim()) return "Enter the sender line for your labels.";
  if (!s.heading.trim()) return "Enter the heading for your labels.";
  if (s.trackUrl.trim()) {
    try {
      if (new URL(s.trackUrl).protocol !== "https:") throw new Error();
    } catch {
      return "The tracking page must be a full link starting with https://";
    }
  }
  return null;
}

export const shippingStore = createDeviceStore("store-shipping", DEFAULT_SHIPPING, (s) => !shippingError(s));

/** `goal` 0 means: use last month's total. */
export const profileStore = createDeviceStore("store-profile", { name: "" });
export const goalStore = createDeviceStore("store-goal", { goal: 0 }, (s) => s.goal >= 0);

export const noticeStore = createDeviceStore("store-notices", { orders: true, waiting: true, messages: true, stock: true, readAt: 0 });

export interface Reply { text: string; at: number }
type Marks = Record<string, { done?: boolean; read?: boolean; starred?: boolean; replies?: Reply[] }>;
export const messageStore = createDeviceStore("store-messages", { marks: {} as Marks });
