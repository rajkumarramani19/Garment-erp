import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceRow } from "@/lib/database.types";
import { isEmployedInMonth, monthDates, summarizeMonth, todayInIndia } from "@/lib/attendance";

const PAGE_SIZE = 1000;

export async function getAttendanceSettings() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("attendance_settings").select("*").eq("id", 1).single();
  if (error) throw new Error(error.message);
  return data;
}

/** Everything both monthly reports need: each employee with their computed month. */
export async function getMonthReport(month: string) {
  const supabase = await createClient();
  const dates = monthDates(month);
  const from = dates[0];
  const to = dates[dates.length - 1];

  // Supabase returns at most 1000 rows per request; 43 staff x 31 days is already more.
  async function fetchPunches() {
    const rows: AttendanceRow[] = [];
    for (let start = 0; ; start += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("attendance")
        .select("*")
        .gte("work_date", from)
        .lte("work_date", to)
        .order("id")
        .range(start, start + PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      rows.push(...data);
      if (data.length < PAGE_SIZE) return rows;
    }
  }

  const [settings, employees, holidays, punches] = await Promise.all([
    getAttendanceSettings(),
    supabase.from("employees").select("*").order("code"),
    supabase.from("holidays").select("*").gte("holiday_date", from).lte("holiday_date", to),
    fetchPunches(),
  ]);
  if (employees.error) throw new Error(employees.error.message);
  if (holidays.error) throw new Error(holidays.error.message);

  const punchesByEmployee = new Map<string, AttendanceRow[]>();
  for (const punch of punches) {
    const list = punchesByEmployee.get(punch.employee_id);
    if (list) list.push(punch);
    else punchesByEmployee.set(punch.employee_id, [punch]);
  }

  const today = todayInIndia();
  const rows = employees.data
    .filter((e) => isEmployedInMonth(e, month))
    .map((employee) => ({
      employee,
      summary: summarizeMonth(
        month,
        employee,
        punchesByEmployee.get(employee.id) ?? [],
        holidays.data,
        settings,
        today
      ),
    }));

  return { settings, from, to, rows };
}
