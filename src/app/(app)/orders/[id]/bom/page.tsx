import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requiredFabricQty, requiredTrimQty, formatNumber } from "@/lib/format";
import { addFabricRow, deleteFabricRow, addTrimRow, deleteTrimRow } from "./actions";

export default async function BomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: order }, { data: fabricRows }, { data: trimRows }] = await Promise.all([
    supabase.from("orders").select("id, style_number, order_qty").eq("id", id).single(),
    supabase.from("fabric_plan").select("*").eq("order_id", id).order("created_at"),
    supabase.from("trims_bom").select("*").eq("order_id", id).order("created_at"),
  ]);

  if (!order) notFound();

  const addFabricWithId = addFabricRow.bind(null, id);
  const addTrimWithId = addTrimRow.bind(null, id);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold">
          Fabric & Trims BOM — {order.style_number}
        </h1>
        <p className="text-sm text-slate-500">Order quantity: {order.order_qty} pcs</p>
      </div>

      <section className="space-y-3">
        <h2 className="font-medium">Fabric plan</h2>
        <div className="card overflow-x-auto p-0">
          <table className="table-base">
            <thead>
              <tr>
                <th>Fabric type</th>
                <th>GSM</th>
                <th>Consumption/pc</th>
                <th>Wastage %</th>
                <th>Required qty</th>
                <th>Supplier</th>
                <th>Lead time (days)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {fabricRows?.map((row) => (
                <tr key={row.id}>
                  <td>{row.fabric_type}</td>
                  <td>{row.gsm ?? "-"}</td>
                  <td>{row.consumption_per_piece}</td>
                  <td>{row.wastage_percent}</td>
                  <td>
                    {formatNumber(
                      requiredFabricQty(row.consumption_per_piece, order.order_qty, row.wastage_percent),
                      2
                    )}
                  </td>
                  <td>{row.supplier ?? "-"}</td>
                  <td>{row.lead_time_days ?? "-"}</td>
                  <td>
                    <form action={deleteFabricRow.bind(null, id, row.id)}>
                      <button type="submit" className="text-xs text-red-600 hover:underline">
                        Remove
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {fabricRows?.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-4 text-center text-slate-400">
                    No fabric rows yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <form action={addFabricWithId} className="card grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          <input className="input" name="fabric_type" placeholder="Fabric type" required />
          <input className="input" name="gsm" type="number" step="0.01" placeholder="GSM" />
          <input
            className="input"
            name="consumption_per_piece"
            type="number"
            step="0.0001"
            placeholder="Consumption/pc"
            required
          />
          <input
            className="input"
            name="wastage_percent"
            type="number"
            step="0.01"
            placeholder="Wastage %"
          />
          <input className="input" name="supplier" placeholder="Supplier" />
          <input className="input" name="lead_time_days" type="number" placeholder="Lead time (days)" />
          <button type="submit" className="btn-primary">
            Add row
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Trims BOM</h2>
        <div className="card overflow-x-auto p-0">
          <table className="table-base">
            <thead>
              <tr>
                <th>Trim item</th>
                <th>Consumption/pc</th>
                <th>Required qty</th>
                <th>Supplier</th>
                <th>Lead time (days)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {trimRows?.map((row) => (
                <tr key={row.id}>
                  <td>{row.trim_name}</td>
                  <td>{row.consumption_per_piece}</td>
                  <td>{formatNumber(requiredTrimQty(row.consumption_per_piece, order.order_qty), 2)}</td>
                  <td>{row.supplier ?? "-"}</td>
                  <td>{row.lead_time_days ?? "-"}</td>
                  <td>
                    <form action={deleteTrimRow.bind(null, id, row.id)}>
                      <button type="submit" className="text-xs text-red-600 hover:underline">
                        Remove
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {trimRows?.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-4 text-center text-slate-400">
                    No trim rows yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <form action={addTrimWithId} className="card grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <input
            className="input"
            name="trim_name"
            placeholder="Trim item (buttons, zippers, labels...)"
            required
          />
          <input
            className="input"
            name="consumption_per_piece"
            type="number"
            step="0.0001"
            placeholder="Consumption/pc"
            required
          />
          <input className="input" name="supplier" placeholder="Supplier" />
          <input className="input" name="lead_time_days" type="number" placeholder="Lead time (days)" />
          <button type="submit" className="btn-primary">
            Add row
          </button>
        </form>
      </section>
    </div>
  );
}
