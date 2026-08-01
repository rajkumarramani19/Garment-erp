import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatNumber } from "@/lib/format";
import { ORDER_STATUSES } from "@/lib/constants";
import { TurnoverChart } from "@/components/dashboard/turnover-chart";

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export default async function DashboardPage() {
  const supabase = await createClient();
  const now = new Date();
  const currentYear = now.getFullYear();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString().slice(0, 10);

  const [{ data: shippedOrders }, { data: allOrders }, { data: stageEntries }] = await Promise.all([
    supabase.from("orders").select("order_value, ship_date").eq("status", "Shipped").not("ship_date", "is", null),
    supabase.from("orders").select("status"),
    supabase
      .from("stage_entries")
      .select("qty_rejected, qty_rework")
      .gte("entry_date", monthStart)
      .lt("entry_date", nextMonthStart),
  ]);

  // monthly turnover for the current year
  const monthlyTotals = new Array(12).fill(0);
  let ytdTotal = 0;
  for (const order of shippedOrders ?? []) {
    if (!order.ship_date) continue;
    const shipDate = new Date(order.ship_date);
    if (shipDate.getFullYear() !== currentYear) continue;
    monthlyTotals[shipDate.getMonth()] += order.order_value;
    ytdTotal += order.order_value;
  }
  const chartData = MONTH_LABELS.map((label, i) => ({ month: label, value: monthlyTotals[i] }));

  const statusCounts: Record<string, number> = {};
  for (const status of ORDER_STATUSES) statusCounts[status] = 0;
  for (const order of allOrders ?? []) {
    statusCounts[order.status] = (statusCounts[order.status] ?? 0) + 1;
  }

  const rejectedThisMonth = (stageEntries ?? []).reduce((sum, e) => sum + e.qty_rejected, 0);
  const reworkThisMonth = (stageEntries ?? []).reduce((sum, e) => sum + e.qty_rework, 0);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Dashboard</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <p className="text-sm text-slate-500">YTD turnover ({currentYear})</p>
          <p className="mt-1 text-2xl font-semibold">{formatCurrency(ytdTotal)}</p>
        </div>
        {ORDER_STATUSES.map((status) => (
          <div key={status} className="card">
            <p className="text-sm text-slate-500">{status}</p>
            <p className="mt-1 text-2xl font-semibold">{statusCounts[status]}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="mb-3 font-medium">Monthly turnover — shipped orders ({currentYear})</h2>
          <TurnoverChart data={chartData} />
        </div>

        <div className="card space-y-4">
          <h2 className="font-medium">This month&apos;s quality</h2>
          <div>
            <p className="text-sm text-slate-500">Rejected pieces</p>
            <p className="text-2xl font-semibold text-red-600">{formatNumber(rejectedThisMonth)}</p>
          </div>
          <div>
            <p className="text-sm text-slate-500">Rework pieces</p>
            <p className="text-2xl font-semibold text-amber-600">{formatNumber(reworkThisMonth)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
