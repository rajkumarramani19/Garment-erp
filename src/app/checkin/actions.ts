"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { isEmployedOn, todayInIndia } from "@/lib/attendance";
import { nameMatches, normalizePhone, verifyOutsideCheckout, verifyPresence, type GpsReading } from "@/lib/checkin";
import { checkPassword, endStaffSession, getStaff, hashPassword, startStaffSession } from "@/lib/staff-auth";
import { getStaffDay } from "@/lib/staff-day";

const MIN_PASSWORD = 4;

function pageUrl(path: string, qr: string, error?: string) {
  const query = new URLSearchParams({ ...(qr && { qr }), ...(error && { error }) }).toString();
  return query ? `${path}?${query}` : path;
}

async function findEmployee(phoneInput: string) {
  const phone = normalizePhone(phoneInput);
  if (!phone) return null;
  const { data, error } = await createAdminClient()
    .from("employees")
    .select("id, name, joined_on, left_on")
    .eq("phone", phone)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data && isEmployedOn(data, todayInIndia()) ? data : null;
}

export async function staffSignIn(formData: FormData) {
  const qr = String(formData.get("qr") ?? "");
  const employee = await findEmployee(String(formData.get("phone") ?? ""));
  const problem = employee
    ? await checkPassword(employee.id, String(formData.get("password") ?? ""))
    : "Phone number or password is wrong.";
  if (!employee || problem) redirect(pageUrl("/checkin", qr, problem ?? undefined));

  await startStaffSession(employee.id);
  redirect(pageUrl("/checkin", qr));
}

/** First-time login. Works only for a phone number and name the admin has already registered. */
export async function staffSetup(formData: FormData) {
  const qr = String(formData.get("qr") ?? "");
  const fail = (message: string): never => redirect(pageUrl("/checkin/setup", qr, message));

  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) fail(`Password needs at least ${MIN_PASSWORD} characters.`);
  if (password.length > 100) fail("Password is too long.");
  if (password !== formData.get("confirm")) fail("The two passwords are different.");

  const employee = await findEmployee(String(formData.get("phone") ?? ""));
  if (!employee || !nameMatches(String(formData.get("name") ?? ""), employee.name)) {
    return fail("This phone number and name are not registered. Please ask the office to add you.");
  }

  const { error } = await createAdminClient()
    .from("staff_logins")
    .insert({ employee_id: employee.id, password_hash: await hashPassword(password) });
  if (error?.code === "23505") fail("A password is already set for this number. Sign in, or ask the office to reset it.");
  if (error) throw new Error(error.message);

  await startStaffSession(employee.id);
  redirect(pageUrl("/checkin", qr));
}

export async function staffSignOut() {
  await endStaffSession();
  redirect("/checkin");
}

export async function punch(
  kind: "in" | "out",
  gps: GpsReading | null,
  qrToken: string | null
): Promise<{ ok: boolean; message: string }> {
  const staff = await getStaff();
  if (!staff) return { ok: false, message: "Please sign in again." };

  const db = createAdminClient();
  const [settings, locations, day] = await Promise.all([
    db.from("attendance_settings").select("checkin_mode").eq("id", 1).single(),
    db.from("work_locations").select("*"),
    getStaffDay(staff.id),
  ]);
  if (settings.error) throw new Error(settings.error.message);
  if (locations.error) throw new Error(locations.error.message);

  if (kind === "in" && day.login) return { ok: false, message: `You already checked in at ${day.login}.` };
  if (kind === "out" && !day.login) return { ok: false, message: "You have not checked in today." };

  const check =
    kind === "out" && staff.worksOutside
      ? verifyOutsideCheckout(locations.data, gps)
      : verifyPresence(settings.data.checkin_mode, locations.data, gps, qrToken);
  if (!check.ok) return check;

  const stamp = { updated_by: null, updated_at: new Date().toISOString() };
  const { error } =
    kind === "in"
      ? await db
          .from("attendance")
          .upsert(
            { employee_id: staff.id, work_date: day.workDate, login_time: day.time, ...stamp },
            { onConflict: "employee_id,work_date" }
          )
      : await db
          .from("attendance")
          .update({ logout_time: day.time, ...stamp })
          .eq("employee_id", staff.id)
          .eq("work_date", day.workDate);
  if (error) throw new Error(error.message);

  const { error: logError } = await db.from("attendance_punches").insert({
    employee_id: staff.id,
    work_date: day.workDate,
    kind,
    method: check.method,
    location_name: check.locationName,
    distance_m: check.distance,
  });
  if (logError) console.error("Could not log punch:", logError.message);

  revalidatePath("/checkin");
  return { ok: true, message: `Checked ${kind} at ${day.time}, ${check.locationName}.` };
}
