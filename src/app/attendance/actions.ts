import { api, formFields } from "@/lib/api";

export async function saveAttendance(data: FormData) {
  const time = (key: string) => String(data.get(key) ?? "").slice(0, 5);
  // Send only rows changed on this screen, so an old open tab can't undo someone else's entry.
  const rows = data
    .getAll("employee_id")
    .map(String)
    .filter(
      (id) =>
        time(`login_${id}`) !== time(`old_login_${id}`) || time(`logout_${id}`) !== time(`old_logout_${id}`)
    )
    .map((id) => ({ employee_id: id, login: time(`login_${id}`), logout: time(`logout_${id}`) }));
  if (rows.length > 0) await api("saveAttendance", { date: data.get("work_date"), rows });
}

export async function saveSettings(data: FormData) {
  const { shift_name, shift_start, ...numbers } = formFields(data);
  const rules = Object.fromEntries(Object.entries(numbers).map(([key, value]) => [key, Number(value)]));
  await api("saveSettings", { shift_name, shift_start, ...rules });
}

export async function saveHoliday(data: FormData) {
  await api("saveHoliday", { ...formFields(data), paid: data.get("paid") === "yes" });
}
