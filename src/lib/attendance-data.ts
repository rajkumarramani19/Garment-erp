import { api } from "@/lib/api";
import { isEmployedInMonth, monthDates, summarizeMonth, todayInIndia } from "@/lib/attendance";
import type { AttendanceRow } from "@/lib/types";

/** Everything the monthly reports need: each employee with their computed month. */
export async function getMonthReport(month: string, companyId?: string) {
  const { settings, employees, holidays, companies, punches } = await api("monthReport", { month });
  const company = companies.find((c) => c.id === companyId) ?? null;
  const companyById = new Map(companies.map((c) => [c.id, c]));

  const punchesByEmployee = new Map<string, AttendanceRow[]>();
  for (const punch of punches) {
    const list = punchesByEmployee.get(punch.employee_id);
    if (list) list.push(punch);
    else punchesByEmployee.set(punch.employee_id, [punch]);
  }

  const today = todayInIndia();
  const rows = employees
    .filter((e) => isEmployedInMonth(e, month) && (!company || e.company_id === company.id))
    .map((employee) => ({
      employee,
      company: companyById.get(employee.company_id),
      summary: summarizeMonth(month, employee, punchesByEmployee.get(employee.id) ?? [], holidays, settings, today),
    }));

  const dates = monthDates(month);
  return { settings, from: dates[0], to: dates[dates.length - 1], rows, companies, company };
}
