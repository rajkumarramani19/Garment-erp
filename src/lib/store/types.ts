export const STORE_ORDER_STATUSES = [
  "Delivered",
  "In transit",
  "Packed",
  "New",
  "Returned",
  "Cancelled",
] as const;
export type StoreOrderStatus = (typeof STORE_ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["UPI", "Cash on delivery", "Cards", "Wallets"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type GarmentKind = "tee" | "shirt" | "hoodie" | "dress" | "trousers";

export interface StoreProduct {
  id: string;
  name: string;
  price: number;
  cost: number;
  kind: GarmentKind;
  color: string;
  imageUrl?: string;
}

export interface StoreOrderLine {
  productId: string;
  qty: number;
  price: number;
}

export interface StoreOrder {
  id: string;
  number: string;
  /** Epoch milliseconds */
  createdAt: number;
  customer: string;
  city: string;
  /** Two-letter id used by the India map */
  stateId: string;
  state: string;
  lines: StoreOrderLine[];
  total: number;
  payment: PaymentMethod;
  status: StoreOrderStatus;
  /** Days from order to delivery; null until delivered */
  deliveryDays: number | null;
}
