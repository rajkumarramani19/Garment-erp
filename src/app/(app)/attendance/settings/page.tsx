"use client";

import { clientPage } from "@/components/client-page";
import { Notice } from "@/components/notice";
import { createClient } from "@/lib/supabase/client";
import { getAttendanceSettings, getCompanies } from "@/lib/attendance-data";
import { formatDate } from "@/lib/format";
import { deleteHoliday, saveCompany, saveHoliday, saveSettings } from "../actions";
import { submit } from "@/lib/page-store";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default clientPage(async () => {
  const supabase = createClient();
  const [settings, companies, { data: holidays, error }] = await Promise.all([
    getAttendanceSettings(),
    getCompanies(),
    supabase.from("holidays").select("*").order("holiday_date", { ascending: false }),
  ]);

  const fields = [
    { name: "shift_name", label: "Shift name", type: "text", value: settings.shift_name },
    { name: "shift_start", label: "Default start time", type: "time", value: settings.shift_start.slice(0, 5) },
    { name: "grace_minutes", label: "Grace minutes", type: "number", value: settings.grace_minutes, min: 0, step: 1 },
    { name: "full_day_hours", label: "Hours for full day", type: "number", value: settings.full_day_hours, min: 0.25, step: 0.25 },
    { name: "half_day_hours", label: "Hours for half day", type: "number", value: settings.half_day_hours, min: 0.25, step: 0.25 },
    { name: "salary_days", label: "Salary days per month", type: "number", value: settings.salary_days, min: 1, step: 1 },
    { name: "salary_hours_per_day", label: "Salary hours per day", type: "number", value: settings.salary_hours_per_day, min: 0.25, step: 0.25 },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Shift & holidays</h1>
      <Notice />

      <form key={JSON.stringify(settings)} onSubmit={submit(saveSettings)} className="card grid grid-cols-1 gap-3 sm:grid-cols-3">
        {fields.map((f) => (
          <div key={f.name}>
            <label className="label" htmlFor={f.name}>
              {f.label}
            </label>
            <input
              className="input"
              id={f.name}
              name={f.name}
              type={f.type}
              defaultValue={f.value}
              min={f.min}
              step={f.step}
              required
            />
          </div>
        ))}
        <div>
          <label className="label" htmlFor="weekly_off_day">
            Weekly off
          </label>
          <select className="input" id="weekly_off_day" name="weekly_off_day" defaultValue={settings.weekly_off_day}>
            {WEEKDAYS.map((day, i) => (
              <option key={day} value={i}>
                {day}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <button type="submit" className="btn-primary">
            Save rules
          </button>
        </div>
      </form>

      <section className="space-y-3">
        <h2 className="font-medium">Companies</h2>
        <p className="text-sm text-slate-600">The name and address print at the top of the monthly report.</p>
        {companies.map((c) => (
          <form key={c.id} onSubmit={submit((data) => saveCompany(c.id, data))} className="card grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
            <input className="input" name="name" aria-label="Company name" defaultValue={c.name} required />
            <input className="input" name="address" aria-label="Address" placeholder="Address" defaultValue={c.address} />
            <button type="submit" className="btn-primary">
              Save
            </button>
          </form>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Holidays</h2>
        {error && <p className="text-sm text-red-600">{error.message}</p>}
        <form onSubmit={submit(saveHoliday)} className="card grid grid-cols-2 gap-3 sm:grid-cols-4">
          <input className="input" name="holiday_date" type="date" aria-label="Holiday date" required />
          <input className="input" name="name" placeholder="Holiday name" required />
          <select className="input" name="paid" aria-label="Payment">
            <option value="yes">With payment</option>
            <option value="no">Without payment</option>
          </select>
          <button type="submit" className="btn-primary">
            Save holiday
          </button>
        </form>
        <div className="card overflow-x-auto p-0">
          <table className="table-base">
            <thead>
              <tr>
                <th>Date</th>
                <th>Holiday</th>
                <th>Payment</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {holidays?.map((h) => (
                <tr key={h.holiday_date}>
                  <td>{formatDate(h.holiday_date)}</td>
                  <td>{h.name}</td>
                  <td>{h.paid ? "With payment" : "Without payment"}</td>
                  <td>
                    <form onSubmit={submit(() => deleteHoliday(h.holiday_date))}>
                      <button type="submit" className="btn-secondary">
                        Remove
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {holidays?.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-slate-400">
                    No holidays added yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
});
