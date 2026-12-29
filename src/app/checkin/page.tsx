import Link from "next/link";
import { PunchButton } from "@/components/punch-button";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatReportDate } from "@/lib/attendance";
import { getStaff } from "@/lib/staff-auth";
import { getStaffDay } from "@/lib/staff-day";
import { staffSignIn, staffSignOut } from "./actions";

export default async function CheckinPage({
  searchParams,
}: {
  searchParams: Promise<{ qr?: string; error?: string }>;
}) {
  const { qr = "", error } = await searchParams;
  const staff = await getStaff();

  if (!staff) {
    return (
      <>
        <h1 className="text-center text-2xl font-semibold">Staff attendance</h1>
        <form action={staffSignIn} className="card space-y-4">
          <input type="hidden" name="qr" value={qr} />
          {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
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
          className="block text-center text-sm text-brand-600 hover:underline"
        >
          First time? Create your password
        </Link>
      </>
    );
  }

  const [day, { data: settings, error: settingsError }] = await Promise.all([
    getStaffDay(staff.id),
    createAdminClient().from("attendance_settings").select("checkin_mode").eq("id", 1).single(),
  ]);
  if (settingsError) throw new Error(settingsError.message);

  return (
    <>
      <div className="text-center">
        <h1 className="text-2xl font-semibold">{staff.name}</h1>
        <p className="mt-1 text-slate-500">{formatReportDate(day.workDate)}</p>
      </div>

      <dl className="card grid grid-cols-2 text-center">
        <div>
          <dt className="text-sm text-slate-500">In time</dt>
          <dd className="text-2xl font-semibold">{day.login ?? "--:--"}</dd>
        </div>
        <div>
          <dt className="text-sm text-slate-500">Out time</dt>
          <dd className="text-2xl font-semibold">{day.logout ?? "--:--"}</dd>
        </div>
      </dl>

      <PunchButton kind={day.login ? "out" : "in"} again={!!day.logout} mode={settings.checkin_mode} qrToken={qr || null} />

      <Link href="/checkin/salary" className="btn-secondary w-full py-3 text-base">
        My attendance & salary
      </Link>

      <form action={staffSignOut} className="text-center">
        <button type="submit" className="text-sm text-slate-500 hover:underline">
          Sign out
        </button>
      </form>
    </>
  );
}
