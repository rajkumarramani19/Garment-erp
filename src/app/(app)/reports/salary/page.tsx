import { PrintButton } from "@/components/print-button";
import { calculateSalary, isValidMonth, todayInIndia } from "@/lib/attendance";
import { getMonthReport } from "@/lib/attendance-data";
import { formatNumber } from "@/lib/format";

export default async function SalaryPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const params = await searchParams;
  const month = isValidMonth(params.month) ? params.month : todayInIndia().slice(0, 7);
  const { settings, from, to, rows } = await getMonthReport(month);
  const lines = rows.map(({ employee, summary }) => ({
    employee,
    summary,
    pay: calculateSalary(employee.monthly_salary, summary, settings),
  }));
  const total = lines.reduce((sum, l) => sum + l.pay.net, 0);
  const title = new Date(`${from}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" });

  return (
    <div className="space-y-6">
      <div className="space-y-4 print:hidden">
        <h1 className="text-xl font-semibold">Salary report</h1>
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

      {todayInIndia() <= to && (
        <p className="text-sm text-amber-800">This month is not finished, so these are estimates.</p>
      )}
      {lines.some((l) => l.summary.missingPunch > 0) && (
        <p className="text-sm text-amber-800 print:hidden">
          Some absent days have an in or out time missing. Correct them under Attendance before paying.
        </p>
      )}

      <section className="report-page card overflow-x-auto print:overflow-visible print:border-0 print:p-0 print:shadow-none">
        <table className="report-table">
          <thead>
            <tr>
              <th colSpan={10} className="text-lg uppercase">
                {title}-{month.slice(0, 4)} - Salary
              </th>
            </tr>
            <tr>
              <th>CODE</th>
              <th>NAME</th>
              <th>MONTHLY SALARY</th>
              <th>PRESENT DAYS</th>
              <th>ABSENT DAYS</th>
              <th>IN/OUT MISSING</th>
              <th>ABSENT AMT</th>
              <th>LATE MINUTES</th>
              <th>LATE AMT</th>
              <th>SALARY TO PAY</th>
            </tr>
          </thead>
          <tbody>
            {lines.map(({ employee, summary, pay }) => (
              <tr key={employee.id} className="text-right">
                <td className="text-center">{employee.code}</td>
                <td className="text-left">{employee.name}</td>
                <td>{formatNumber(employee.monthly_salary)}</td>
                <td>{summary.present}</td>
                <td>{summary.absent}</td>
                <td className={summary.missingPunch > 0 ? "font-bold text-red-700" : undefined}>
                  {summary.missingPunch}
                </td>
                <td>{formatNumber(pay.absentAmount, 2)}</td>
                <td>{summary.lateMinutes}</td>
                <td>{formatNumber(pay.lateAmount)}</td>
                <td className="font-bold">{formatNumber(pay.net)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="text-right font-bold">
              <td colSpan={9}>TOTAL</td>
              <td>{formatNumber(total)}</td>
            </tr>
          </tfoot>
        </table>
      </section>
    </div>
  );
}
