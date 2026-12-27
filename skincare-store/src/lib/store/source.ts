import "server-only";
import { SAMPLE_PRODUCTS, sampleAdSpend, sampleOrders } from "./sample-data";
import type { FollowerDay, InstagramPost } from "./instagram";
import { sampleFollowers, sampleInstagramPosts, sampleStories } from "./sample-instagram";
import type { InstagramStory } from "./stories";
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
