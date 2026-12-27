import { STORE_TIMEZONE, STORE_UTC_OFFSET_MINUTES } from "./config";

export const DAY_MS = 86_400_000;
const OFFSET_MS = STORE_UTC_OFFSET_MINUTES * 60_000;

/** Whole days since the epoch, counted in store time. */
export const dayIndex = (ms: number) => Math.floor((ms + OFFSET_MS) / DAY_MS);
export const dayStart = (index: number) => index * DAY_MS - OFFSET_MS;
export const startOfDay = (ms: number) => dayStart(dayIndex(ms));
export const storeHour = (ms: number) => new Date(ms + OFFSET_MS).getUTCHours();

/** Start of the store-time month containing `ms`, moved by `shift` months. */
export function startOfMonth(ms: number, shift = 0): number {
  const d = new Date(ms + OFFSET_MS);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + shift, 1) - OFFSET_MS;
}

export function formatDay(ms: number): string {
  return new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: STORE_TIMEZONE });
}

export function formatMonth(ms: number): string {
  return new Date(ms).toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: STORE_TIMEZONE });
}

export function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString("en-IN", {
    day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: STORE_TIMEZONE,
  });
}
