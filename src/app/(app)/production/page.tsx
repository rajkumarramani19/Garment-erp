import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import type { StageEntry } from "@/lib/database.types";

type StageEntryWithOrder = StageEntry & {
  order: { style_number: string; lot_number: string | null } | null;
};

export default async function ProductionPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stage_entries")
    .select("*, order:orders(style_number, lot_number)")
    .order("entry_date", { ascending: false })
    .limit(200);
  const entries = data as unknown as StageEntryWithOrder[] | null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Production stage entries</h1>
        <Link href="/production/new" className="btn-primary">
          New entry
        </Link>
      </div>

      {error && <p className="text-sm text-red-600">{error.message}</p>}

      <div className="card overflow-x-auto p-0">
        <table className="table-base">
          <thead>
            <tr>
              <th>Date</th>
              <th>Order</th>
              <th>Stage</th>
              <th>Contractor</th>
              <th>Done</th>
              <th>Rejected</th>
              <th>Rework</th>
              <th>Approval</th>
            </tr>
          </thead>
          <tbody>
            {entries?.map((entry) => {
              const order = entry.order;
              return (
                <tr key={entry.id}>
                  <td>{formatDate(entry.entry_date)}</td>
                  <td>
                    {order?.style_number ?? "-"}
                    {order?.lot_number ? ` / ${order.lot_number}` : ""}
                  </td>
                  <td>{entry.stage}</td>
                  <td>{entry.contractor_name}</td>
                  <td>{entry.qty_done}</td>
                  <td>{entry.qty_rejected}</td>
                  <td>{entry.qty_rework}</td>
                  <td>
                    <StatusBadge value={entry.approval_status} />
                  </td>
                </tr>
              );
            })}
            {entries?.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-400">
                  No stage entries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
