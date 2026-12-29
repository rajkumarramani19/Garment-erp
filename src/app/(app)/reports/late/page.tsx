import { PrintButton } from "@/components/print-button";
import { isValidMonth, lateDeduction, todayInIndia } from "@/lib/attendance";
import { getMonthReport } from "@/lib/attendance-data";

export default async function LateHoursPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const params = await searchParams;
  const month = isValidMonth(params.month) ? params.month : todayInIndia().slice(0, 7);
  const { settings, from, rows } = await getMonthReport(month);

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
        <h1 className="text-xl font-semibold">Late hours report</h1>
        <form key={month} className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="month">
              Month
            </label>
            <input className="input" id="month" name="month" type="month" defaultValue={month} required />
          </div>
          <button type="submit" className="btn-secondary">
            Show
          </button>
          <PrintButton />
        </form>
      </div>

      <section className="report-page card overflow-x-auto print:overflow-visible print:border-0 print:p-0 print:shadow-none">
        <table className="report-table">
          <thead>
            <tr>
              <th colSpan={10} className="text-lg uppercase">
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
