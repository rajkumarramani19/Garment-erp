import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/status-badge";
import { formatCurrency, formatDate } from "@/lib/format";

export default async function OrdersPage() {
  const supabase = await createClient();
  const { data: orders, error } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Orders</h1>
        <Link href="/orders/new" className="btn-primary">
          New order
        </Link>
      </div>

      {error && <p className="text-sm text-red-600">{error.message}</p>}

      <div className="card overflow-x-auto p-0">
        <table className="table-base">
          <thead>
            <tr>
              <th>Style / Lot</th>
              <th>Customer</th>
              <th>Qty</th>
              <th>Order value</th>
              <th>Status</th>
              <th>Ship date</th>
            </tr>
          </thead>
          <tbody>
            {orders?.map((order) => (
              <tr key={order.id} className="hover:bg-slate-50">
                <td>
                  <Link href={`/orders/${order.id}`} className="font-medium text-brand-600 hover:underline">
                    {order.style_number}
                  </Link>
                  {order.lot_number && <span className="ml-1 text-slate-400">/ {order.lot_number}</span>}
                </td>
                <td>{order.customer}</td>
                <td>{order.order_qty}</td>
                <td>{formatCurrency(order.order_value)}</td>
                <td>
                  <StatusBadge value={order.status} />
                </td>
                <td>{formatDate(order.ship_date)}</td>
              </tr>
            ))}
            {orders?.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-slate-400">
                  No orders yet. Create your first order to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
