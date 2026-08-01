import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { approveStageEntry } from "../production/actions";
import type { StageEntry } from "@/lib/database.types";

type StageEntryWithOrder = StageEntry & {
  order: { style_number: string; lot_number: string | null } | null;
};

export default async function ApprovalsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stage_entries")
    .select("*, order:orders(style_number, lot_number)")
    .eq("approval_status", "pending")
    .order("entry_date", { ascending: true });
  const entries = data as unknown as StageEntryWithOrder[] | null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Pending approvals</h1>
        <p className="text-sm text-slate-500">
          Only approved entries count toward a contractor&apos;s payable quantity.
        </p>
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
              <th></th>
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
                    <form action={approveStageEntry.bind(null, entry.id)}>
                      <button type="submit" className="btn-primary px-3 py-1 text-xs">
                        Approve
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
            {entries?.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-400">
                  Nothing pending. All caught up.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
