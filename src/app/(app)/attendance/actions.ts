"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isValidDate } from "@/lib/attendance";

function revalidateReports() {
  revalidatePath("/attendance");
  revalidatePath("/attendance/settings");
  revalidatePath("/reports/attendance");
  revalidatePath("/reports/late");
  revalidatePath("/reports/salary");
}

export async function saveAttendance(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const workDate = String(formData.get("work_date"));
  if (!isValidDate(workDate)) throw new Error("Invalid date");

  const time = (key: string) => String(formData.get(key) ?? "").slice(0, 5);
  const updatedAt = new Date().toISOString();

  // Write only rows changed on this screen, so an old open tab can't undo someone else's entry.
  const rows = formData
    .getAll("employee_id")
    .map(String)
    .filter(
      (id) =>
        time(`login_${id}`) !== time(`old_login_${id}`) || time(`logout_${id}`) !== time(`old_logout_${id}`)
    )
    .map((id) => ({
      employee_id: id,
      work_date: workDate,
      login_time: time(`login_${id}`) || null,
      logout_time: time(`logout_${id}`) || null,
      updated_by: user?.id ?? null,
      updated_at: updatedAt,
    }));

  if (rows.length > 0) {
    const { error } = await supabase.from("attendance").upsert(rows, { onConflict: "employee_id,work_date" });
    if (error) throw new Error(error.message);
  }
  revalidateReports();
}

export async function saveSettings(formData: FormData) {
  const supabase = await createClient();
  const text = (key: string) => String(formData.get(key) ?? "").trim();

  const { error } = await supabase
    .from("attendance_settings")
    .update({
      shift_name: text("shift_name"),
      shift_start: text("shift_start"),
      grace_minutes: Number(text("grace_minutes")),
      full_day_hours: Number(text("full_day_hours")),
      half_day_hours: Number(text("half_day_hours")),
      weekly_off_day: Number(text("weekly_off_day")),
      salary_days: Number(text("salary_days")),
      salary_hours_per_day: Number(text("salary_hours_per_day")),
    })
    .eq("id", 1);
  if (error) throw new Error(error.message);
  revalidateReports();
}

export async function saveCompany(id: string, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("companies")
    .update({ name: String(formData.get("name")).trim(), address: String(formData.get("address") ?? "").trim() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidateReports();
}

export async function saveHoliday(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("holidays").upsert({
    holiday_date: String(formData.get("holiday_date")),
    name: String(formData.get("name")).trim(),
    paid: formData.get("paid") === "yes",
  });
  if (error) throw new Error(error.message);
  revalidateReports();
}

export async function deleteHoliday(date: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("holidays").delete().eq("holiday_date", date);
  if (error) throw new Error(error.message);
  revalidateReports();
}
