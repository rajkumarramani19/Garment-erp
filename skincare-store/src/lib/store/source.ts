import "server-only";
import type { AdCampaign, AdDay } from "./ads";
import { sampleAdDays, sampleCampaigns } from "./sample-ads";
import { SAMPLE_PRODUCTS, sampleAdSpend, sampleOrders } from "./sample-data";
import { buildNotices, isOpen, type LiveData } from "./live";
import type { FollowerDay, InstagramPost } from "./instagram";
import { productResults } from "./products";
import { sampleConversations, sampleVisitors } from "./sample-live";
import { sampleFollowers, sampleInstagramPosts, sampleStories } from "./sample-instagram";
import type { InstagramStory } from "./stories";
import { DAY_MS } from "./time";
import type { StoreOrder, StoreProduct } from "./types";

/**
 * The only place the store pages get data from. Connecting Shopify, the ad
 * accounts and Instagram means replacing these function bodies; the pages stay the same.
 */
export const USING_SAMPLE_DATA = true;

/** Orders created in [from, to), oldest first. */
export async function getStoreOrders(from: number, to: number, now: number): Promise<StoreOrder[]> {
  return sampleOrders(from, to, now);
}

export async function getStoreProducts(): Promise<StoreProduct[]> {
  return SAMPLE_PRODUCTS;
}

export async function getAdSpend(from: number, to: number): Promise<number> {
  return sampleAdSpend(from, to);
}

/** Ad campaigns on Meta and Google. */
export async function getAdCampaigns(now: number): Promise<AdCampaign[]> {
  return sampleCampaigns(now);
}

/** One row per campaign per day in [from, to). Spend adds up to getAdSpend. */
export async function getAdDays(from: number, to: number, now: number): Promise<AdDay[]> {
  return sampleAdDays(from, to, now);
}

/** Posts published in [from, to), oldest first. */
export async function getInstagramPosts(from: number, to: number, now: number): Promise<InstagramPost[]> {
  return sampleInstagramPosts(from, to, now);
}

/** One entry per day, oldest first. */
export async function getFollowers(from: number, to: number): Promise<FollowerDay[]> {
  return sampleFollowers(from, to);
}

/** Stories published in [from, to), oldest first. */
export async function getStories(from: number, to: number, now: number): Promise<InstagramStory[]> {
  return sampleStories(from, to, now);
}

/** Visitors, open orders, stock, messages and notifications shown around every page. */
export async function getLiveData(now: number, me: Pick<LiveData, "phone" | "admin" | "team">): Promise<LiveData> {
  const [recent, products] = await Promise.all([getStoreOrders(now - 30 * DAY_MS, now + 1, now), getStoreProducts()]);
  const conversations = sampleConversations(now);
  return {
    ...me, now, conversations,
    visitors: sampleVisitors(now),
    openOrders: recent.filter(isOpen).length,
    notices: buildNotices(recent, conversations, productResults(products, recent, [], 30), me.team, now),
  };
}
