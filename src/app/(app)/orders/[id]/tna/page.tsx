import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TNA_MILESTONES } from "@/lib/constants";
import { milestoneStatus } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { updateMilestone } from "./actions";
import type { TnaMilestoneRow } from "@/lib/database.types";

export default async function TnaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: order }, { data: milestones }] = await Promise.all([
    supabase.from("orders").select("id, style_number, ship_date").eq("id", id).single(),
    supabase.from("tna_milestones").select("*").eq("order_id", id),
  ]);

  if (!order) notFound();

  const byMilestone = new Map<string, TnaMilestoneRow>();
  for (const m of milestones ?? []) byMilestone.set(m.milestone, m);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">TNA calendar — {order.style_number}</h1>

      <div className="card overflow-x-auto p-0">
        <table className="table-base">
          <thead>
            <tr>
              <th>Milestone</th>
              <th>Planned date / Actual date / Status</th>
            </tr>
          </thead>
          <tbody>
            {TNA_MILESTONES.map((milestoneName) => {
              const row = byMilestone.get(milestoneName);
              if (!row) return null;
              const status = milestoneStatus(row.planned_date, row.actual_date);
              const updateWithIds = updateMilestone.bind(null, id, row.id);
              return (
                <tr key={row.id}>
                  <td className="font-medium">{milestoneName}</td>
                  <td className="p-0">
                    <form action={updateWithIds} className="flex items-center gap-3 px-3 py-2">
                      <input
                        className="input"
                        type="date"
                        name="planned_date"
                        defaultValue={row.planned_date ?? ""}
                      />
                      <input
                        className="input"
                        type="date"
                        name="actual_date"
                        defaultValue={row.actual_date ?? ""}
                      />
                      <StatusBadge value={status} />
                      <button type="submit" className="btn-secondary shrink-0">
                        Save
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-500">
        Red = late (past planned date with no actual date, or completed after the planned date). Green = on
        track or completed on time.
      </p>
    </div>
  );
}
