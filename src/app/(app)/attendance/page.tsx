import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isEmployedOn, isValidDate, todayInIndia } from "@/lib/attendance";
import { saveAttendance } from "./actions";

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const params = await searchParams;
  const date = isValidDate(params.date) ? params.date : todayInIndia();
  const supabase = await createClient();

  const [employees, attendance, punches] = await Promise.all([
    supabase.from("employees").select("*").order("code"),
    supabase.from("attendance").select("*").eq("work_date", date),
    supabase.from("attendance_punches").select("*").eq("work_date", date).order("punched_at"),
  ]);
  const error = employees.error ?? attendance.error ?? punches.error;
  const staff = (employees.data ?? []).filter((e) => isEmployedOn(e, date));
  const byEmployee = new Map((attendance.data ?? []).map((a) => [a.employee_id, a]));

  // later punches overwrite earlier ones, matching the saved out time
  const punchNote = new Map(
    (punches.data ?? []).map((p) => [
      `${p.employee_id}-${p.kind}`,
      `${p.method === "gps_and_qr" ? "GPS + QR" : p.method.toUpperCase()}, ${p.location_name}${p.distance_m === null ? "" : `, ${p.distance_m} m`}`,
    ])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Daily attendance</h1>
        <div className="flex gap-2">
          <Link href="/attendance/check-in" className="btn-secondary">
            GPS & QR check-in
          </Link>
          <Link href="/attendance/settings" className="btn-secondary">
            Shift & holidays
          </Link>
        </div>
      </div>

      <form className="flex items-end gap-3">
        <div>
          <label className="label" htmlFor="date">
            Date
          </label>
          <input key={date} className="input" id="date" name="date" type="date" defaultValue={date} required />
        </div>
        <button type="submit" className="btn-secondary">
          Show
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error.message}</p>}

      {!error && (
        <form key={date} action={saveAttendance} className="space-y-3">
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
                      <td className="font-medium md:font-normal">{e.name}</td>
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
            <button type="submit" className="btn-primary">
              Save attendance
            </button>
          )}
        </form>
      )}
    </div>
  );
}
