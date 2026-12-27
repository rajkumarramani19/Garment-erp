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

/** Packaging drawn when a product has no photo */
export type PackKind = "dropper" | "tube" | "jar" | "pump" | "bar";

export interface StoreProduct {
  id: string;
  name: string;
  price: number;
  cost: number;
  /** Units on hand; null when Shopify does not count stock for it. */
  stock: number | null;
  kind: PackKind;
  color: string;
  imageUrl?: string;
}

export interface StoreOrderLine {
  productId: string;
  qty: number;
  price: number;
}

export interface ShippingAddress {
  line1: string;
  line2: string;
  pin: string;
  phone: string;
}

export interface StoreOrder {
  id: string;
  number: string;
  /** Epoch milliseconds */
  createdAt: number;
  customerId: string;
  customer: string;
  address: ShippingAddress;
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
