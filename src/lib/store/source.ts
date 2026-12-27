import "server-only";
import { SAMPLE_PRODUCTS, sampleAdSpend, sampleOrders } from "./sample-data";
import type { StoreOrder, StoreProduct } from "./types";

/**
 * The only place the store pages get data from. Connecting Shopify and the ad
 * accounts means replacing these function bodies; the pages stay the same.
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
