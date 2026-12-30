"use client";

import Link from "next/link";
import { clientPage } from "@/components/client-page";
import { Notice } from "@/components/notice";
import { PunchButton } from "@/components/punch-button";
import { StaffShell } from "@/components/staff-shell";
import { APP_COMPANIES } from "@/lib/constants";
import { submit } from "@/lib/page-store";
import { getStaffToday, staffSignIn, staffSignOut } from "@/lib/staff";

export default clientPage(async ({ qr = "" }) => {
  const day = await getStaffToday();

  if (!day) {
    return (
      <StaffShell title="Welcome" subtitle={APP_COMPANIES}>
        <form onSubmit={submit(staffSignIn)} className="space-y-4">
          <input type="hidden" name="qr" value={qr} />
          <Notice />
          <div>
            <label className="label" htmlFor="phone">
              Phone number
            </label>
            <input className="input text-base" id="phone" name="phone" type="tel" autoComplete="tel" required />
          </div>
          <div>
            <label className="label" htmlFor="password">
              Password
            </label>
            <input
              className="input text-base"
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
          <button type="submit" className="btn-primary w-full py-3 text-base">
            Sign in
          </button>
        </form>
        <Link
          href={qr ? `/checkin/setup?qr=${encodeURIComponent(qr)}` : "/checkin/setup"}
          className="btn-secondary w-full py-3 text-base"
        >
          First time? Create your password
        </Link>
      </StaffShell>
    );
  }

  const hour = Number(day.time.slice(0, 2));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const dateLabel = new Date(`${day.work_date}T00:00:00Z`).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

  return (
    <StaffShell title={day.name} subtitle={`${greeting}. ${dateLabel}`} tab="today" qr={qr}>
      <dl className="grid grid-cols-2 divide-x-2 divide-dashed divide-slate-200 text-center">
        {[
          ["In time", day.login],
          ["Out time", day.logout],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="text-3xl font-bold tabular-nums">{value ?? <span className="text-slate-400">--:--</span>}</dd>
          </div>
        ))}
      </dl>

      <PunchButton kind={day.login ? "out" : "in"} again={!!day.logout} mode={day.checkin_mode} qrToken={qr || null} />

      <form onSubmit={submit(staffSignOut)} className="text-center">
        <button type="submit" className="min-h-11 px-4 text-slate-600 hover:underline">
          Sign out
        </button>
      </form>
    </StaffShell>
  );
});
