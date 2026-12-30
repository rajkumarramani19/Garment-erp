"use client";

import clsx from "clsx";
import { clientPage } from "@/components/client-page";
import { Redirect } from "@/components/redirect";
import { StaffShell } from "@/components/staff-shell";
import { calculateSalary, formatReportDate, isEmployedInMonth, isValidMonth, todayInIndia } from "@/lib/attendance";
import { formatCurrency } from "@/lib/format";
import { getStaffMonth } from "@/lib/staff";

const DAY_TONE: Record<string, string> = {
  X: "bg-emerald-50 text-emerald-900",
  "/": "bg-amber-100 text-amber-900",
  A: "bg-thread-50 text-thread-700",
};

export default clientPage(async (params) => {
  const current = todayInIndia().slice(0, 7);
  const month = isValidMonth(params.month) && params.month <= current ? params.month : current;
  const own = await getStaffMonth(month);
  if (!own) return <Redirect to="/checkin" />;

  const { employee, settings, summary } = own;
  const employed = isEmployedInMonth(employee, month);
  const pay = calculateSalary(employee.monthly_salary, summary, settings);
  const lines = [
    ["Monthly salary", formatCurrency(employee.monthly_salary)],
    [`Absent, ${summary.absent} days`, `- ${formatCurrency(pay.absentAmount)}`],
    [`Late, ${summary.lateMinutes} minutes`, `- ${formatCurrency(pay.lateAmount)}`],
  ];
  const firstWeekday = new Date(`${month}-01T00:00:00Z`).getUTCDay();

  return (
    <StaffShell title={employee.name} subtitle="My attendance and salary" tab="salary" qr={params.qr}>
      <form key={month} className="flex gap-2">
        {params.qr && <input type="hidden" name="qr" value={params.qr} />}
        <input className="input text-base" name="month" type="month" aria-label="Month" defaultValue={month} max={current} required />
        <button type="submit" className="btn-secondary">
          Show
        </button>
      </form>

      {!employed ? (
        <p className="py-8 text-center text-slate-600">No record for this month.</p>
      ) : (
        <>
          <section>
            <p className="text-slate-600">{month === current ? "Salary so far (estimate)" : "Salary"}</p>
            <p className="text-4xl font-bold tabular-nums">{formatCurrency(pay.net)}</p>
            <hr className="stitch my-4 border-slate-200" />
            <dl className="space-y-2">
              {lines.map(([label, value]) => (
                <div key={label} className="flex justify-between">
                  <dt className="text-slate-600">{label}</dt>
                  <dd className="font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {summary.missingPunch > 0 && (
            <p className="rounded-2xl bg-thread-50 px-4 py-3 text-thread-700">
              {summary.missingPunch} absent day(s) have an in or out time missing. Tell the office if you worked.
            </p>
          )}

          <section>
            <h2 className="mb-2 text-lg font-bold">
              Present {summary.present}, absent {summary.absent}
            </h2>
            <ol className="grid grid-cols-7 gap-1 text-center">
              {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                <li key={i} aria-hidden="true" className="text-sm text-slate-600">
                  {d}
                </li>
              ))}
              {summary.days.map((d, i) => (
                <li
                  key={d.date}
                  style={i === 0 ? { gridColumnStart: firstWeekday + 1 } : undefined}
                  className={clsx("rounded-lg py-1", DAY_TONE[d.remark] ?? "bg-slate-50 text-slate-600")}
                >
                  <span className="block text-sm font-semibold">{Number(d.date.slice(8))}</span>
                  <span className="block min-h-4 text-xs">{d.remark}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-sm text-slate-600">X present, / half day, A absent, WH weekly off, HWP/HOP holiday</p>
          </section>

          <details>
            <summary className="min-h-11 cursor-pointer py-2 font-semibold text-brand-700">All in and out times</summary>
            <table className="table-base tabular-nums">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>In</th>
                  <th>Out</th>
                  <th>Late</th>
                </tr>
              </thead>
              <tbody>
                {summary.days
                  .filter((d) => d.login || d.logout)
                  .map((d) => (
                    <tr key={d.date}>
                      <td>{formatReportDate(d.date).slice(0, 5)}</td>
                      <td>{d.login ?? "-"}</td>
                      <td>{d.logout ?? "-"}</td>
                      <td>{d.lateMinutes > 0 ? `${d.lateMinutes} min` : "-"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </StaffShell>
  );
});
