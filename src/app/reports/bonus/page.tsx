"use client";

import Link from "next/link";
import { clientPage } from "@/components/client-page";
import { CompanySelect } from "@/components/company-select";
import { PrintButton } from "@/components/print-button";
import { api } from "@/lib/api";
import { calculateBonus, formatReportDate, isEmployedOn, isValidDate, todayInIndia } from "@/lib/attendance";
import { formatNumber } from "@/lib/format";

function serviceText(months: number) {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (rest || !years) parts.push(`${rest} ${rest === 1 ? "month" : "months"}`);
  return parts.join(" ");
}

export default clientPage(async (params) => {
  const date = isValidDate(params.date) ? params.date : todayInIndia();
  const { employees, companies } = await api("employees");
  const company = companies.find((c) => c.id === params.company) ?? null;
  const lines = employees
    .filter((e) => isEmployedOn(e, date) && (!company || e.company_id === company.id))
    .map((employee) => ({
      employee,
      bonus: employee.joined_on ? calculateBonus(employee.monthly_salary, employee.joined_on, date) : null,
    }));
  const total = lines.reduce((sum, l) => sum + (l.bonus?.amount ?? 0), 0);
  const missing = lines.filter((l) => !l.bonus).length;

  return (
    <div className="space-y-6">
      <div className="space-y-4 print:hidden">
        <h1 className="text-2xl font-bold">Diwali bonus</h1>
        <form key={`${date}-${company?.id}`} className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="date">
              Diwali date
            </label>
            <input className="input" id="date" name="date" type="date" defaultValue={date} required />
          </div>
          <CompanySelect companies={companies} value={company?.id ?? ""} />
          <button type="submit" className="btn-secondary">
            Show
          </button>
          <PrintButton />
        </form>
        <p className="text-sm text-slate-600">
          2 years or more: 2 months&apos; salary. Less than 2 years: 2 months&apos; salary × completed months ÷ 24, so 1
          year gets 1 month&apos;s salary. Only office logins can see this page.
        </p>
      </div>

      {missing > 0 && (
        <p className="text-sm font-medium text-amber-800">
          {missing} {missing === 1 ? "person has" : "people have"} no joining date, so their bonus is not in the total.
        </p>
      )}

      <section className="space-y-3 md:hidden print:hidden" aria-label="Bonus by person">
        <p className="rounded-2xl bg-brand-800 p-4 text-white">
          Total bonus
          <strong className="block text-3xl tabular-nums">₹{formatNumber(total)}</strong>
        </p>
        {lines.map(({ employee, bonus }) => (
          <div key={employee.id} className="card">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-semibold">{employee.name}</h2>
              {bonus && <span className="text-xl font-bold tabular-nums">₹{formatNumber(bonus.amount)}</span>}
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Monthly salary ₹{formatNumber(employee.monthly_salary)}
              {bonus && employee.joined_on && (
                <>
                  <br />
                  Joined {formatReportDate(employee.joined_on)}, {serviceText(bonus.months)}
                  {bonus.full && " (full bonus)"}
                </>
              )}
            </p>
            {!bonus && (
              <Link href={`/employees?edit=${employee.id}`} className="btn-secondary mt-3">
                Add joining date
              </Link>
            )}
          </div>
        ))}
        {lines.length === 0 && <p className="text-center text-slate-500">No employees on this date.</p>}
      </section>

      <section className="report-page card hidden overflow-x-auto md:block print:!block print:overflow-visible print:border-0 print:p-0 print:shadow-none">
        <table className="report-table">
          <thead>
            <tr>
              <th colSpan={6} className="text-lg uppercase">
                {company && `${company.name}: `}
                Diwali bonus - {formatReportDate(date)}
              </th>
            </tr>
            <tr>
              <th>CODE</th>
              <th>NAME</th>
              <th>JOINED ON</th>
              <th>SERVICE</th>
              <th>MONTHLY SALARY</th>
              <th>BONUS</th>
            </tr>
          </thead>
          <tbody>
            {lines.map(({ employee, bonus }) => (
              <tr key={employee.id} className="text-right">
                <td className="text-center">{employee.code}</td>
                <td className="text-left">{employee.name}</td>
                <td className="text-center">
                  {employee.joined_on ? (
                    formatReportDate(employee.joined_on)
                  ) : (
                    <>
                      <Link
                        href={`/employees?edit=${employee.id}`}
                        className="font-medium text-brand-600 hover:underline print:hidden"
                      >
                        Add joining date
                      </Link>
                      <span className="hidden print:inline">-</span>
                    </>
                  )}
                </td>
                <td className="text-center">{bonus ? serviceText(bonus.months) : "-"}</td>
                <td>{formatNumber(employee.monthly_salary)}</td>
                <td className="font-bold">{bonus ? formatNumber(bonus.amount) : "-"}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="text-right font-bold">
              <td colSpan={5}>TOTAL</td>
              <td>{formatNumber(total)}</td>
            </tr>
          </tfoot>
        </table>
      </section>
    </div>
  );
});
