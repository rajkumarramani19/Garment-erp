"use client";

import Link from "next/link";
import { clientPage } from "@/components/client-page";
import { Notice } from "@/components/notice";
import { StaffShell } from "@/components/staff-shell";
import { submit } from "@/lib/page-store";
import { staffSetup } from "@/lib/staff";

const FIELDS = [
  { name: "phone", label: "Phone number", type: "tel", autoComplete: "tel" },
  { name: "name", label: "Your name", type: "text", autoComplete: "name" },
  { name: "password", label: "Choose a password", type: "password", autoComplete: "new-password" },
  { name: "confirm", label: "Type the password again", type: "password", autoComplete: "new-password" },
];

export default clientPage(async ({ qr = "" }) => {
  return (
    <StaffShell title="Create your password" subtitle="First time here">
      <p className="text-slate-600">Use the phone number and name the office registered for you.</p>
      <form onSubmit={submit(staffSetup)} className="space-y-4">
        <input type="hidden" name="qr" value={qr} />
        <Notice />
        {FIELDS.map((f) => (
          <div key={f.name}>
            <label className="label" htmlFor={f.name}>
              {f.label}
            </label>
            <input
              className="input text-base"
              id={f.name}
              name={f.name}
              type={f.type}
              autoComplete={f.autoComplete}
              minLength={f.type === "password" ? 4 : undefined}
              required
            />
          </div>
        ))}
        <button type="submit" className="btn-primary w-full py-3 text-base">
          Save and continue
        </button>
      </form>
      <Link
        href={qr ? `/checkin?qr=${encodeURIComponent(qr)}` : "/checkin"}
        className="btn-secondary w-full py-3 text-base"
      >
        Already have a password? Sign in
      </Link>
    </StaffShell>
  );
});
