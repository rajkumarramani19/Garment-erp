import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OrderForm } from "@/components/orders/order-form";
import { updateOrder } from "../actions";
import { formatDate } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: order }, { data: statusLog }] = await Promise.all([
    supabase.from("orders").select("*").eq("id", id).single(),
    supabase
      .from("order_status_log")
      .select("*")
      .eq("order_id", id)
      .order("changed_at", { ascending: false }),
  ]);

  if (!order) notFound();

  const updateOrderWithId = updateOrder.bind(null, id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">
            {order.style_number} {order.lot_number ? `/ ${order.lot_number}` : ""}
          </h1>
          <p className="text-sm text-slate-500">{order.customer}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/orders/${id}/bom`} className="btn-secondary">
            Fabric & Trims BOM
          </Link>
          <Link href={`/orders/${id}/tna`} className="btn-secondary">
            TNA Calendar
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <OrderForm order={order} action={updateOrderWithId} />
        </div>

        <div className="card">
          <h2 className="mb-3 font-medium">Status history</h2>
          <ul className="space-y-3">
            {statusLog?.map((log) => (
              <li key={log.id} className="flex items-center justify-between text-sm">
                <StatusBadge value={log.status} />
                <span className="text-slate-500">{formatDate(log.changed_at)}</span>
              </li>
            ))}
            {statusLog?.length === 0 && <p className="text-sm text-slate-400">No history yet.</p>}
          </ul>
        </div>
      </div>
    </div>
  );
}
