"use client";

import { clientPage } from "@/components/client-page";
import { Notice } from "@/components/notice";
import { CompanySelect } from "@/components/company-select";
import { createClient } from "@/lib/supabase/client";
import { getAttendanceSettings, getCompanies } from "@/lib/attendance-data";
import { isEmployedOn, isValidDate, minutesLate, todayInIndia } from "@/lib/attendance";
import clsx from "clsx";
import { saveAttendance } from "./actions";
import { submit } from "@/lib/page-store";

export default clientPage(async (params) => {
  const date = isValidDate(params.date) ? params.date : todayInIndia();
  const supabase = createClient();

  const [employees, attendance, punches, settings, companies] = await Promise.all([
    supabase.from("employees").select("*").order("code"),
    supabase.from("attendance").select("*").eq("work_date", date),
    supabase.from("attendance_punches").select("*").eq("work_date", date).order("punched_at"),
    getAttendanceSettings(),
    getCompanies(),
  ]);
  const error = employees.error ?? attendance.error ?? punches.error;
  const company = companies.find((c) => c.id === params.company);
  const staff = (employees.data ?? []).filter(
    (e) => isEmployedOn(e, date) && (!company || e.company_id === company.id)
  );
  const byEmployee = new Map((attendance.data ?? []).map((a) => [a.employee_id, a]));

  const lateBy = (id: string) => {
    const login = byEmployee.get(id)?.login_time;
    const employee = staff.find((e) => e.id === id);
    return login && employee ? minutesLate(login, employee, settings) : 0;
  };
  const arrived = staff.filter((e) => byEmployee.get(e.id)?.login_time).length;
  const overview = [
    { label: "Came in", value: arrived, tone: "bg-emerald-50 text-emerald-900" },
    { label: "Late", value: staff.filter((e) => lateBy(e.id) > 0).length, tone: "bg-thread-50 text-thread-700" },
    { label: "No in time", value: staff.length - arrived, tone: "bg-slate-100 text-slate-700" },
  ];

  // later punches overwrite earlier ones, matching the saved out time
  const punchNote = new Map(
    (punches.data ?? []).map((p) => [
      `${p.employee_id}-${p.kind}`,
      `${p.method === "gps_and_qr" ? "GPS + QR" : p.method.toUpperCase()}, ${p.location_name}${p.distance_m === null ? "" : `, ${p.distance_m} m`}`,
    ])
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Daily attendance</h1>
      <Notice />

      <form className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="date">
            Date
          </label>
          <input key={date} className="input" id="date" name="date" type="date" defaultValue={date} required />
        </div>
        <CompanySelect key={company?.id} companies={companies} value={company?.id ?? ""} />
        <button type="submit" className="btn-secondary">
          Show
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error.message}</p>}

      {!error && staff.length > 0 && (
        <dl className="grid grid-cols-3 gap-2 md:max-w-xl md:gap-4">
          {overview.map((o) => (
            <div key={o.label} className={clsx("flex flex-col-reverse rounded-2xl p-3 md:p-4", o.tone)}>
              <dt className="text-sm">{o.label}</dt>
              <dd className="text-3xl font-bold tabular-nums">{o.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {!error && (
        <form key={`${date}-${company?.id}`} onSubmit={submit(saveAttendance)} className="space-y-3">
          <input type="hidden" name="work_date" value={date} />
          <div className="card overflow-x-auto p-0">
            <table className="table-base">
              <thead className="hidden md:table-header-group">
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Designation</th>
                  <th>In time</th>
                  <th>Out time</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((e) => {
                  const login = byEmployee.get(e.id)?.login_time?.slice(0, 5) ?? "";
                  const logout = byEmployee.get(e.id)?.logout_time?.slice(0, 5) ?? "";
                  return (
                    <tr
                      key={`${e.id}-${login}-${logout}`}
                      className="grid grid-cols-2 border-b border-slate-200 py-2 max-md:[&>td]:border-0 max-md:[&>td]:py-1 md:table-row"
                    >
                      <td className="hidden md:table-cell">{e.code}</td>
                      <td className="font-semibold">
                        {e.name}
                        {lateBy(e.id) > 0 && (
                          <span className="badge ml-2 bg-thread-50 text-thread-700">{lateBy(e.id)} min late</span>
                        )}
                      </td>
                      <td className="text-right text-slate-500 md:text-left md:text-slate-900">{e.designation}</td>
                      <td>
                        <span className="text-xs text-slate-500 md:hidden">In time</span>
                        <input type="hidden" name="employee_id" value={e.id} />
                        <input type="hidden" name={`old_login_${e.id}`} value={login} />
                        <input type="hidden" name={`old_logout_${e.id}`} value={logout} />
                        <input
                          className="input"
                          type="time"
                          name={`login_${e.id}`}
                          defaultValue={login}
                          aria-label={`${e.name} in time`}
                        />
                        <p className="mt-1 text-xs text-slate-500">{punchNote.get(`${e.id}-in`)}</p>
                      </td>
                      <td>
                        <span className="text-xs text-slate-500 md:hidden">Out time</span>
                        <input
                          className="input"
                          type="time"
                          name={`logout_${e.id}`}
                          defaultValue={logout}
                          aria-label={`${e.name} out time`}
                        />
                        <p className="mt-1 text-xs text-slate-500">{punchNote.get(`${e.id}-out`)}</p>
                      </td>
                    </tr>
                  );
                })}
                {staff.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-slate-400">
                      No employees on this date. Add them under Employees.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {staff.length > 0 && (
            <button type="submit" className="btn-primary w-full md:w-auto">
              Save attendance
            </button>
          )}
        </form>
      )}
    </div>
  );
});
