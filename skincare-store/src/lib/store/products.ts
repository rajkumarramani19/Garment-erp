import { LOW_STOCK_DAYS } from "./config";
import { bestSellers } from "./metrics";
import type { StoreOrder, StoreProduct } from "./types";

export type StockState = "ok" | "low" | "out" | "untracked";

export interface ProductResult {
  product: StoreProduct;
  units: number;
  previousUnits: number;
  sales: number;
  /** Share of the price left after the product's cost, 0..1; null without a price. */
  margin: number | null;
  /** Days the stock lasts at the recent pace; null when it can't be worked out. */
  daysLeft: number | null;
  state: StockState;
}

/** `orders` and `previous` cover two equal spans of `days` days. Best sellers first. */
export function productResults(products: StoreProduct[], orders: StoreOrder[], previous: StoreOrder[], days: number): ProductResult[] {
  const totals = (list: StoreOrder[]) => new Map(bestSellers(list, products, products.length).map((b) => [b.product.id, b]));
  const now = totals(orders);
  const before = totals(previous);
  return products
    .map((product): ProductResult => {
      const units = now.get(product.id)?.units ?? 0;
      const daysLeft = product.stock !== null && units > 0 ? Math.floor(product.stock / (units / days)) : null;
      const state = product.stock === null ? "untracked" : product.stock <= 0 ? "out" : daysLeft !== null && daysLeft <= LOW_STOCK_DAYS ? "low" : "ok";
      return {
        product, units, daysLeft, state,
        previousUnits: before.get(product.id)?.units ?? 0,
        sales: now.get(product.id)?.sales ?? 0,
        margin: product.price > 0 ? (product.price - product.cost) / product.price : null,
      };
    })
    .sort((a, b) => b.units - a.units || a.product.name.localeCompare(b.product.name));
}
