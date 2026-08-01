import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PRODUCTION_STAGES } from "@/lib/constants";
import { formatCurrency, formatNumber } from "@/lib/format";
import { setContractorRate } from "./actions";

export default async function ContractorsPage() {
  const supabase = await createClient();

  const [{ data: rates }, { data: summary }] = await Promise.all([
    supabase.from("contractor_rates").select("*").order("contractor_name"),
    supabase
      .from("contractor_payable_summary")
      .select("*")
      .order("contractor_name")
      .order("stage"),
  ]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Contractors & payments</h1>
        <Link href="/contractors/payments" className="btn-secondary">
          Weekly summary
        </Link>
      </div>

      <section className="space-y-3">
        <h2 className="font-medium">Set rate per contractor / stage</h2>
        <form action={setContractorRate} className="card grid grid-cols-2 gap-3 sm:grid-cols-4">
          <input className="input" name="contractor_name" placeholder="Contractor / team name" required />
          <select className="input" name="stage" required>
            {PRODUCTION_STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            className="input"
            name="rate_per_piece"
            type="number"
            step="0.01"
            min={0}
            placeholder="Rate per piece"
            required
          />
          <button type="submit" className="btn-primary">
            Save rate
          </button>
        </form>

        <div className="card overflow-x-auto p-0">
          <table className="table-base">
            <thead>
              <tr>
                <th>Contractor</th>
                <th>Stage</th>
                <th>Rate / piece</th>
              </tr>
            </thead>
            <tbody>
              {rates?.map((r) => (
                <tr key={r.id}>
                  <td>{r.contractor_name}</td>
                  <td>{r.stage}</td>
                  <td>{formatCurrency(r.rate_per_piece)}</td>
                </tr>
              ))}
              {rates?.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-4 text-center text-slate-400">
                    No rates set yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Payable summary (all-time, approved entries only)</h2>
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
              {summary?.map((s) => (
                <tr key={`${s.contractor_name}-${s.stage}`}>
                  <td>{s.contractor_name}</td>
                  <td>{s.stage}</td>
                  <td>{formatNumber(s.approved_qty)}</td>
                  <td>{formatCurrency(s.rate_per_piece)}</td>
                  <td className="font-medium">{formatCurrency(s.payable_amount)}</td>
                </tr>
              ))}
              {summary?.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-slate-400">
                    No approved entries yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
