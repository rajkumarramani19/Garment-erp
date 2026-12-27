import { ShippingDesk } from "@/components/store/shipping-desk";
import { rangeWindow } from "@/lib/store/metrics";
import { getStoreOrders, getStoreProducts } from "@/lib/store/source";

export default async function ShippingPage() {
  const now = Date.now();
  const { from, to } = rangeWindow("90d", now);
  const [orders, products] = await Promise.all([getStoreOrders(from, to, now), getStoreProducts()]);
  const names = new Map(products.map((p) => [p.id, p.name]));

  const waiting = orders
    .filter((o) => o.status === "New" || o.status === "Packed")
    .map((o) => ({
      id: o.id,
      number: o.number,
      customer: o.customer,
      ...o.address,
      city: o.city,
      state: o.state,
      status: o.status,
      payment: o.payment,
      items: o.lines.map((l) => `${l.qty} × ${names.get(l.productId) ?? "Item"}`).join(", "),
    }));
  return <ShippingDesk orders={waiting} />;
}
