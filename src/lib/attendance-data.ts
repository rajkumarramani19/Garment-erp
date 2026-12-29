import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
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

/** Everything the monthly reports need: each employee with their computed month. */
export async function getMonthReport(month: string, companyId?: string) {
  return buildMonthReport(await createClient(), month, { companyId });
}

/** One employee's month for their own phone screen. The caller must pass the signed-in staff member's id. */
export async function getStaffMonth(month: string, employeeId: string) {
  const { settings, rows } = await buildMonthReport(createAdminClient(), month, { employeeId });
  return { settings, row: rows[0] };
}

type Db = ReturnType<typeof createAdminClient>;

async function buildMonthReport(supabase: Db, month: string, only: { employeeId?: string; companyId?: string }) {
  const { employeeId } = only;
  const dates = monthDates(month);
  const from = dates[0];
  const to = dates[dates.length - 1];

  // Supabase returns at most 1000 rows per request; 43 staff x 31 days is already more.
  async function fetchPunches() {
    const rows: AttendanceRow[] = [];
    for (let start = 0; ; start += PAGE_SIZE) {
      let query = supabase.from("attendance").select("*").gte("work_date", from).lte("work_date", to);
      if (employeeId) query = query.eq("employee_id", employeeId);
      const { data, error } = await query
        .order("id")
        .range(start, start + PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      rows.push(...data);
      if (data.length < PAGE_SIZE) return rows;
    }
  }

  const allEmployees = supabase.from("employees").select("*");
  const [settings, employees, holidays, companies, punches] = await Promise.all([
    supabase.from("attendance_settings").select("*").eq("id", 1).single(),
    (employeeId ? allEmployees.eq("id", employeeId) : allEmployees).order("code"),
    supabase.from("holidays").select("*").gte("holiday_date", from).lte("holiday_date", to),
    supabase.from("companies").select("*").order("created_at").order("name", { ascending: false }),
    fetchPunches(),
  ]);
  if (settings.error) throw new Error(settings.error.message);
  if (employees.error) throw new Error(employees.error.message);
  if (holidays.error) throw new Error(holidays.error.message);

  if (companies.error) throw new Error(companies.error.message);
  const company = companies.data.find((c) => c.id === only.companyId) ?? null;
  const companyById = new Map(companies.data.map((c) => [c.id, c]));

  const punchesByEmployee = new Map<string, AttendanceRow[]>();
  for (const punch of punches) {
    const list = punchesByEmployee.get(punch.employee_id);
    if (list) list.push(punch);
    else punchesByEmployee.set(punch.employee_id, [punch]);
  }

  const today = todayInIndia();
  const rows = employees.data
    .filter((e) => isEmployedInMonth(e, month) && (!company || e.company_id === company.id))
    .map((employee) => ({
      employee,
      company: companyById.get(employee.company_id),
      summary: summarizeMonth(
        month,
        employee,
        punchesByEmployee.get(employee.id) ?? [],
        holidays.data,
        settings.data,
        today
      ),
    }));

  return { settings: settings.data, from, to, rows, companies: companies.data, company };
}

export async function getCompanies() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("companies")
    .select("*")
    .order("created_at")
    .order("name", { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}
