import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { timeInIndia, todayInIndia } from "@/lib/attendance";

/** Before this hour, an open shift from yesterday is still the current one. */
const DAY_ENDS_AT = "06:00";

/** The attendance day a staff member is on now, and its times so far. */
export async function getStaffDay(employeeId: string) {
  const today = todayInIndia();
  const time = timeInIndia();
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

  const { data, error } = await createAdminClient()
    .from("attendance")
    .select("work_date, login_time, logout_time")
    .eq("employee_id", employeeId)
    .gte("work_date", yesterday)
    .lte("work_date", today);
  if (error) throw new Error(error.message);

  const todayRow = data.find((r) => r.work_date === today);
  const previous = data.find((r) => r.work_date === yesterday);
  const stillOnYesterday =
    time < DAY_ENDS_AT && !todayRow?.login_time && !!previous?.login_time && !previous.logout_time;
  const row = stillOnYesterday ? previous : todayRow;

  return {
    workDate: stillOnYesterday ? yesterday : today,
    time,
    login: row?.login_time?.slice(0, 5) ?? null,
    logout: row?.logout_time?.slice(0, 5) ?? null,
  };
}
