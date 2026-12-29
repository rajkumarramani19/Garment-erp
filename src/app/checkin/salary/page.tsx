import Link from "next/link";
import { redirect } from "next/navigation";
import { calculateSalary, formatReportDate, isValidMonth, todayInIndia } from "@/lib/attendance";
import { getStaffMonth } from "@/lib/attendance-data";
import { formatCurrency } from "@/lib/format";
import { getStaff } from "@/lib/staff-auth";

export default async function MySalaryPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const staff = await getStaff();
  if (!staff) redirect("/checkin");

  const params = await searchParams;
  const current = todayInIndia().slice(0, 7);
  const month = isValidMonth(params.month) && params.month <= current ? params.month : current;
  // Always the signed-in person's own id: nothing in the URL can choose another employee.
  const { settings, row } = await getStaffMonth(month, staff.id);

  const pay = row && calculateSalary(row.employee.monthly_salary, row.summary, settings);
  const lines = row &&
    pay && [
      ["Monthly salary", formatCurrency(row.employee.monthly_salary)],
      ["Present days", String(row.summary.present)],
      ["Weekly offs", String(row.summary.weeklyOff)],
      ["Absent days", String(row.summary.absent)],
      ["Absent deduction", `- ${formatCurrency(pay.absentAmount)}`],
      ["Late minutes", String(row.summary.lateMinutes)],
      ["Late deduction", `- ${formatCurrency(pay.lateAmount)}`],
    ];

  return (
    <>
      <h1 className="text-center text-2xl font-semibold">{staff.name}</h1>
      <form key={month} className="flex gap-2">
        <input className="input text-base" name="month" type="month" aria-label="Month" defaultValue={month} max={current} required />
        <button type="submit" className="btn-secondary">
          Show
        </button>
      </form>

      {!row || !pay || !lines ? (
        <p className="text-center text-slate-500">No record for this month.</p>
      ) : (
        <>
          <section className="card space-y-2">
            <dl className="space-y-2">
              {lines.map(([label, value]) => (
                <div key={label} className="flex justify-between">
                  <dt className="text-slate-600">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-semibold">
                <dt>Salary</dt>
                <dd>{formatCurrency(pay.net)}</dd>
              </div>
            </dl>
            {month === current && <p className="text-sm text-amber-800">Estimate. This month is not finished.</p>}
          </section>

          {row.summary.missingPunch > 0 && (
            <p className="text-sm text-amber-800">
              {row.summary.missingPunch} absent day(s) have an in or out time missing. Tell the office if you worked.
            </p>
          )}

          <div className="card p-0">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>In</th>
                  <th>Out</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {row.summary.days
                  .filter((d) => d.remark !== "" || d.login)
                  .map((d) => (
                    <tr key={d.date}>
                      <td>{formatReportDate(d.date).slice(0, 5)}</td>
                      <td>{d.login ?? "-"}</td>
                      <td>{d.logout ?? "-"}</td>
                      <td>{d.remark}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <p className="p-3 text-xs text-slate-500">X present, / half day, A absent, WH weekly off, HWP/HOP holiday</p>
          </div>
        </>
      )}
      <Link href="/checkin" className="block text-center text-sm text-brand-600 hover:underline">
        Back to check in
      </Link>
    </>
  );
}
