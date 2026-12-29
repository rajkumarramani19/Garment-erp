import type { Company } from "@/lib/database.types";

/** Report/attendance filter; empty means both companies. */
export function CompanySelect({ companies, value }: { companies: Company[]; value: string }) {
  return (
    <div>
      <label className="label" htmlFor="company">
        Company
      </label>
      <select className="input" id="company" name="company" defaultValue={value}>
        <option value="">All companies</option>
        {companies.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </div>
  );
}
