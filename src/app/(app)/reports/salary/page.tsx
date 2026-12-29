import { CompanySelect } from "@/components/company-select";
import { PrintButton } from "@/components/print-button";
import { calculateSalary, isValidMonth, todayInIndia } from "@/lib/attendance";
import { getMonthReport } from "@/lib/attendance-data";
import { formatNumber } from "@/lib/format";

export default async function SalaryPage({ searchParams }: { searchParams: Promise<{ month?: string; company?: string }> }) {
  const params = await searchParams;
  const month = isValidMonth(params.month) ? params.month : todayInIndia().slice(0, 7);
  const { settings, from, to, rows, companies, company } = await getMonthReport(month, params.company);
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
        <h1 className="text-2xl font-bold">Salary report</h1>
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

      {todayInIndia() <= to && (
        <p className="text-sm text-amber-800">This month is not finished, so these are estimates.</p>
      )}
      {lines.some((l) => l.summary.missingPunch > 0) && (
        <p className="text-sm text-amber-800 print:hidden">
          Some absent days have an in or out time missing. Correct them under Attendance before paying.
        </p>
      )}

      <section className="space-y-3 md:hidden print:hidden" aria-label="Salary by person">
        <p className="rounded-2xl bg-brand-800 p-4 text-white">
          Total to pay
          <strong className="block text-3xl tabular-nums">₹{formatNumber(total)}</strong>
        </p>
        {lines.map(({ employee, summary, pay }) => (
          <div key={employee.id} className="card">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-semibold">{employee.name}</h2>
              <span className="text-xl font-bold tabular-nums">₹{formatNumber(pay.net)}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Monthly salary ₹{formatNumber(employee.monthly_salary)}
              <br />
              Absent {summary.absent} days, cut ₹{formatNumber(pay.absentAmount)}
              <br />
              Late {summary.lateMinutes} min, cut ₹{formatNumber(pay.lateAmount)}
            </p>
            {summary.missingPunch > 0 && (
              <p className="mt-2 text-sm font-medium text-thread-700">
                {summary.missingPunch} absent day(s) with an in or out time missing
              </p>
            )}
          </div>
        ))}
      </section>

      <section className="report-page card hidden overflow-x-auto md:block print:!block print:overflow-visible print:border-0 print:p-0 print:shadow-none">
        <table className="report-table">
          <thead>
            <tr>
              <th colSpan={10} className="text-lg uppercase">
                {company && `${company.name}: `}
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
                <td className={summary.missingPunch > 0 ? "font-bold text-thread-700" : undefined}>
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
