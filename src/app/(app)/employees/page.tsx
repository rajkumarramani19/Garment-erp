import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAttendanceSettings, getCompanies } from "@/lib/attendance-data";
import { formatCurrency, formatDate } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { resetStaffLogin, saveEmployee } from "./actions";

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; error?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const [{ data: employees, error }, settings, companies] = await Promise.all([
    supabase.from("employees").select("*").order("code"),
    getAttendanceSettings(),
    getCompanies(),
  ]);
  const companyName = new Map(companies.map((c) => [c.id, c.name]));
  const defaultStart = settings.shift_start.slice(0, 5);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: logins } = user
    ? await createAdminClient().from("staff_logins").select("employee_id")
    : { data: null };
  const hasLogin = new Set(logins?.map((l) => l.employee_id));
  const editing = employees?.find((e) => e.id === params.edit);

  const fields = [
    { name: "code", label: "Employee code", type: "text", value: editing?.code, required: true },
    { name: "name", label: "Name", type: "text", value: editing?.name, required: true },
    { name: "phone", label: "Phone (for check-in login)", type: "tel", value: editing?.phone ?? "" },
    { name: "department", label: "Department", type: "text", value: editing?.department, required: true },
    { name: "designation", label: "Designation", type: "text", value: editing?.designation, required: true },
    { name: "monthly_salary", label: "Monthly salary", type: "number", value: editing?.monthly_salary, required: true },
    { name: "shift_start", label: `Start time (empty = ${defaultStart})`, type: "time", value: editing?.shift_start?.slice(0, 5) ?? "" },
    { name: "joined_on", label: "Joined on (optional)", type: "date", value: editing?.joined_on ?? "" },
    { name: "left_on", label: "Last working day (if left)", type: "date", value: editing?.left_on ?? "" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Employees</h1>
      {(params.error || error) && <p className="text-sm text-red-600">{params.error ?? error?.message}</p>}

      <form key={editing?.id ?? "new"} action={saveEmployee} className="card grid grid-cols-1 gap-3 sm:grid-cols-4">
        <input type="hidden" name="id" value={editing?.id ?? ""} />
        <div>
          <label className="label" htmlFor="company_id">
            Company
          </label>
          <select className="input" id="company_id" name="company_id" defaultValue={editing?.company_id} required>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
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
              required={f.required}
              {...(f.type === "number" && { min: 0, step: "0.01" })}
            />
          </div>
        ))}
        <div>
          <label className="label" htmlFor="gender">
            Gender
          </label>
          <select className="input" id="gender" name="gender" defaultValue={editing?.gender ?? "MALE"}>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
        <label className="flex min-h-11 items-center gap-3 sm:col-span-4">
          <input
            type="checkbox"
            name="works_outside"
            defaultChecked={editing?.works_outside}
            className="h-5 w-5 shrink-0 accent-brand-600"
          />
          Goes outside for work (checks in at the office, can check out from anywhere)
        </label>
        <div className="flex gap-2 sm:col-span-4">
          <button type="submit" className="btn-primary">
            {editing ? "Save changes" : "Add employee"}
          </button>
          {editing && (
            <Link href="/employees" className="btn-secondary">
              Cancel
            </Link>
          )}
        </div>
      </form>

      <div className="card overflow-x-auto p-0">
        <table className="table-base">
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>Company</th>
              <th>Phone</th>
              <th>Check-in login</th>
              <th>Department</th>
              <th>Designation</th>
              <th>Start time</th>
              <th>Salary</th>
              <th>Last working day</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {employees?.map((e) => (
              <tr key={e.id}>
                <td>{e.code}</td>
                <td>{e.name}</td>
                <td>{companyName.get(e.company_id)}</td>
                <td>{e.phone ?? "-"}</td>
                <td>
                  {hasLogin.has(e.id) ? (
                    <form action={resetStaffLogin.bind(null, e.id)}>
                      <button type="submit" className="text-brand-600 hover:underline">
                        Reset password
                      </button>
                    </form>
                  ) : e.phone ? (
                    "Not set up yet"
                  ) : (
                    "Needs phone"
                  )}
                </td>
                <td>{e.department}</td>
                <td>
                  {e.designation}
                  {e.works_outside && <span className="badge ml-2 bg-brand-50 text-brand-700">Outside</span>}
                </td>
                <td>{e.shift_start?.slice(0, 5) ?? defaultStart}</td>
                <td>{formatCurrency(e.monthly_salary)}</td>
                <td>{formatDate(e.left_on)}</td>
                <td>
                  <Link href={`/employees?edit=${e.id}`} className="text-brand-600 hover:underline">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
            {employees?.length === 0 && (
              <tr>
                <td colSpan={11} className="py-4 text-center text-slate-400">
                  No employees yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
