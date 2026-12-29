import { CompanySelect } from "@/components/company-select";
import { PrintButton } from "@/components/print-button";
import { isValidMonth, lateDeduction, todayInIndia } from "@/lib/attendance";
import { getMonthReport } from "@/lib/attendance-data";

export default async function LateHoursPage({ searchParams }: { searchParams: Promise<{ month?: string; company?: string }> }) {
  const params = await searchParams;
  const month = isValidMonth(params.month) ? params.month : todayInIndia().slice(0, 7);
  const { settings, from, rows, companies, company } = await getMonthReport(month, params.company);

  const lines = rows.map(({ employee, summary }) => ({
    employee,
    lateMinutes: summary.lateMinutes,
    ...lateDeduction(employee.monthly_salary, summary.lateMinutes, settings),
  }));
  // Rounded once, from the exact amounts, so it can differ by a rupee or so from adding the rounded column.
  const total = Math.round(lines.reduce((sum, l) => sum + l.amount, 0));
  const title = new Date(`${from}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" });

  return (
    <div className="space-y-6">
      <div className="space-y-4 print:hidden">
        <h1 className="text-2xl font-bold">Late hours report</h1>
        <form key={`${month}-${company?.id}`} className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="month">
              Month
            </label>
            <input className="input" id="month" name="month" type="month" defaultValue={month} required />
          </div>
          <CompanySelect companies={companies} value={company?.id ?? ""} />
          <button type="submit" className="btn-secondary">
            Show
          </button>
          <PrintButton />
        </form>
      </div>

      <section className="space-y-3 md:hidden print:hidden" aria-label="Late hours by person">
        <p className="rounded-2xl bg-brand-800 p-4 text-white">
          Total late amount
          <strong className="block text-3xl tabular-nums">₹{total}</strong>
        </p>
        {lines.map((l) => (
          <div key={l.employee.id} className="card flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">{l.employee.name}</h2>
              <p className="text-sm text-slate-600">{l.employee.designation}</p>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-xl font-bold">₹{Math.round(l.amount)}</p>
              <p className={l.lateMinutes > 0 ? "text-sm text-thread-700" : "text-sm text-slate-600"}>
                {l.lateMinutes} min late
              </p>
            </div>
          </div>
        ))}
      </section>

      <section className="report-page card hidden overflow-x-auto md:block print:!block print:overflow-visible print:border-0 print:p-0 print:shadow-none">
        <table className="report-table">
          <thead>
            <tr>
              <th colSpan={10} className="text-lg uppercase">
                {company && `${company.name}: `}
                {title}-{month.slice(0, 4)} - Month of late hours
              </th>
            </tr>
            <tr>
              <th>S.NO</th>
              <th>NAME</th>
              <th>DEPT</th>
              <th>SALARY AMT</th>
              <th>PER DAY</th>
              <th>ONE HOUR</th>
              <th>ONE MINUTE</th>
              <th>LATE MINUTES</th>
              <th>LATE SALARY AMT</th>
              <th>SSC DL/2</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.employee.id} className="text-right">
                <td className="text-center">{i + 1}</td>
                <td className="text-left">{l.employee.name}</td>
                <td className="text-left">{l.employee.designation}</td>
                <td>{l.employee.monthly_salary}</td>
                <td>{l.perDay.toFixed(2)}</td>
                <td>{l.perHour.toFixed(2)}</td>
                <td>{l.perMinute.toFixed(2)}</td>
                <td>{l.lateMinutes}</td>
                <td>{l.amount.toFixed(2)}</td>
                <td>{Math.round(l.amount)}</td>
              </tr>
            ))}
            {lines.length === 0 && (
              <tr>
                <td colSpan={10}>No employees for this month.</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="text-right font-bold">
              <td colSpan={9}>TOTAL</td>
              <td>{total}</td>
            </tr>
          </tfoot>
        </table>
      </section>
    </div>
  );
}
