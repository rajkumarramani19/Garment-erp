import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import type { ContractorWeeklySummary } from "@/lib/database.types";

export default async function WeeklyPaymentsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contractor_weekly_summary")
    .select("*")
    .order("week_start", { ascending: false });

  const weeks = new Map<string, ContractorWeeklySummary[]>();
  for (const row of data ?? []) {
    const key = row.week_start;
    if (!weeks.has(key)) weeks.set(key, []);
    weeks.get(key)!.push(row);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold">Weekly contractor payments</h1>
        <p className="text-sm text-slate-500">Approved quantity x rate, grouped by week (Mon-Sun).</p>
      </div>

      {error && <p className="text-sm text-red-600">{error.message}</p>}

      {[...weeks.entries()].map(([weekStart, rows]) => {
        const weekTotal = rows.reduce((sum, r) => sum + r.payable_amount, 0);
        return (
          <section key={weekStart} className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h2 className="font-medium">
                Week of {formatDate(weekStart)} - {formatDate(rows[0].week_end)}
              </h2>
              <span className="text-sm font-medium text-slate-600">Total: {formatCurrency(weekTotal)}</span>
            </div>
            <div className="card overflow-x-auto p-0">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Contractor</th>
                    <th>Stage</th>
                    <th>Approved qty</th>
                    <th>Rate / piece</th>
                    <th>Payable amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={`${r.contractor_name}-${r.stage}`}>
                      <td>{r.contractor_name}</td>
                      <td>{r.stage}</td>
                      <td>{formatNumber(r.approved_qty)}</td>
                      <td>{formatCurrency(r.rate_per_piece)}</td>
                      <td className="font-medium">{formatCurrency(r.payable_amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      {weeks.size === 0 && <p className="text-slate-400">No approved entries yet.</p>}
    </div>
  );
}
