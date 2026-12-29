import Link from "next/link";
import { CompanySelect } from "@/components/company-select";
import { PrintButton } from "@/components/print-button";
import { formatMinutes, formatReportDate, isValidMonth, todayInIndia } from "@/lib/attendance";
import { getMonthReport } from "@/lib/attendance-data";

export default async function MonthlyAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; employee?: string; company?: string }>;
}) {
  const params = await searchParams;
  const month = isValidMonth(params.month) ? params.month : todayInIndia().slice(0, 7);
  const { from, to, rows, companies, company } = await getMonthReport(month, params.company);
  const selected = rows.some((r) => r.employee.id === params.employee) ? params.employee : "";
  const pages = selected ? rows.filter((r) => r.employee.id === selected) : rows;

  return (
    <div className="space-y-6 print:space-y-0">
      <div className="space-y-4 print:hidden">
        <h1 className="text-2xl font-bold">Monthly attendance report</h1>
        <form key={`${month}-${selected}-${company?.id}`} className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="month">
              Month
            </label>
            <input className="input" id="month" name="month" type="month" defaultValue={month} required />
          </div>
          <div>
            <label className="label" htmlFor="employee">
              Employee
            </label>
            <select className="input" id="employee" name="employee" defaultValue={selected}>
              <option value="">All employees</option>
              {rows.map(({ employee }) => (
                <option key={employee.id} value={employee.id}>
                  {employee.code} - {employee.name}
                </option>
              ))}
            </select>
          </div>
          <CompanySelect companies={companies} value={company?.id ?? ""} />
          <button type="submit" className="btn-secondary">
            Show
          </button>
          <PrintButton />
        </form>
      </div>

      {pages.length === 0 && <p className="text-slate-400">No employees for this month.</p>}

      {pages.map(({ employee, summary, company: employer }) => (
        <section key={employee.id} className="report-page card max-w-4xl overflow-x-auto print:overflow-visible space-y-3 print:border-0 print:p-0 print:shadow-none">
          <header className="text-center">
            <h2 className="text-lg font-bold uppercase">{employer?.name}</h2>
            <p className="text-sm font-semibold uppercase">{employer?.address}</p>
            <p className="mt-2 text-left text-sm font-semibold">
              Monthly Consolidate Report From {formatReportDate(from)} To {formatReportDate(to)}
            </p>
          </header>

          <table className="report-table">
            <thead>
              <tr>
                <th>Report On</th>
                <th>Shift</th>
                <th>LogIn</th>
                <th>LogOut</th>
                <th>Total Hours</th>
                <th>Remarks</th>
              </tr>
              <tr className="text-left">
                <th colSpan={3}>Department: {employee.department}</th>
                <th colSpan={3}>Designation: {employee.designation}</th>
              </tr>
              <tr className="text-left">
                <th colSpan={3}>
                  Employee Code & Name: {employee.code} {employee.name}
                </th>
                <th colSpan={3}>Gender: {employee.gender}</th>
              </tr>
            </thead>
            <tbody>
              {summary.days.map((d) => (
                <tr key={d.date}>
                  <td>
                    <Link href={`/attendance?date=${d.date}`} className="hover:underline">
                      {formatReportDate(d.date)}
                    </Link>
                  </td>
                  <td>{d.shift}</td>
                  <td>{d.login}</td>
                  <td>{d.logout}</td>
                  <td>{d.workedMinutes !== null && formatMinutes(d.workedMinutes)}</td>
                  <td>{d.remark}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="report-table">
            <thead>
              <tr>
                <th rowSpan={2}>CUMULATIVE REPORTS</th>
                <th>Days In A Month</th>
                <th>Weekly Off</th>
                <th>Holidays</th>
                <th>Present Days</th>
                <th>Absent Days</th>
              </tr>
              <tr>
                <td>{summary.days.length}</td>
                <td>{summary.weeklyOff.toFixed(2)}</td>
                <td>{summary.holidays.toFixed(2)}</td>
                <td>{summary.present.toFixed(2)}</td>
                <td>{summary.absent.toFixed(2)}</td>
              </tr>
            </thead>
          </table>

          <p className="text-xs">
            X - Present, / - Half day present, A - Absent, HWP - Holiday with Payment, HOP - Holiday without Payment, WH -
            Weekly Off, (-) - Not employed
          </p>
        </section>
      ))}
    </div>
  );
}
