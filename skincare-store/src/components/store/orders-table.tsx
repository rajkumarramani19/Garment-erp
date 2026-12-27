import type { StoreOrder } from "@/lib/store/types";
import { formatRupees } from "@/lib/store/format";
import { formatDateTime } from "@/lib/store/time";
import { StatusDot } from "./order-charts";

export function OrdersTable({ orders }: { orders: StoreOrder[] }) {
  if (!orders.length) return <p className="muted py-6 text-center text-sm">No orders match.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="muted">
          <tr className="border-b border-[var(--line)]">
            {["Order", "Date", "Customer", "City", "Payment", "Status"].map((h) => (
              <th key={h} scope="col" className="py-2 pr-4 font-medium">{h}</th>
            ))}
            <th scope="col" className="py-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} className="border-b border-[var(--line)] last:border-0">
              <td className="py-2.5 pr-4 font-medium">{o.number}</td>
              <td className="muted whitespace-nowrap py-2.5 pr-4">{formatDateTime(o.createdAt)}</td>
              <td className="py-2.5 pr-4">{o.customer}</td>
              <td className="py-2.5 pr-4">{o.city}</td>
              <td className="whitespace-nowrap py-2.5 pr-4">{o.payment}</td>
              <td className="py-2.5 pr-4"><StatusDot status={o.status} /></td>
              <td className="py-2.5 text-right tabular-nums">{formatRupees(o.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
