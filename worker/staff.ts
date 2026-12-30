import type { D1Database } from "@cloudflare/workers-types";
import { isEmployedOn, isValidMonth, timeInIndia, todayInIndia } from "../src/lib/attendance";
import { nameMatches, normalizePhone, verifyPresence, type GpsReading } from "../src/lib/checkin";
import type { AttendanceRow, AttendanceSettings, Employee, Holiday, WorkLocation } from "../src/lib/types";
import { checkPassword, endSession, getSession, newCredentials, readPasswordKey, startSession } from "./auth";
import { oneOf, text, UserError, type Input } from "./http";
import type { Context } from "./index";

/** Before this hour, an open shift from yesterday is still the current one. */
const DAY_ENDS_AT = "06:00";

async function employeeByPhone(db: D1Database, input: Input): Promise<Employee | null> {
  const phone = normalizePhone(String(input.phone ?? ""));
  const employee = phone && (await db.prepare("SELECT * FROM employees WHERE phone = ?").bind(phone).first<Employee>());
  return employee && isEmployedOn(employee, todayInIndia()) ? employee : null;
}

/** The signed-in person. Always taken from the session: nothing in a request can choose another employee. */
async function currentStaff({ db, request }: Context): Promise<Employee | null> {
  const id = await getSession(db, request, "staff");
  const employee = id && (await db.prepare("SELECT * FROM employees WHERE id = ?").bind(id).first<Employee>());
  return employee && isEmployedOn(employee, todayInIndia()) ? employee : null;
}

/** The attendance day someone is on now, and its times so far. */
async function currentDay(db: D1Database, employeeId: string) {
  const today = todayInIndia();
  const time = timeInIndia();
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const { results } = await db
    .prepare("SELECT * FROM attendance WHERE employee_id = ? AND work_date IN (?, ?)")
    .bind(employeeId, yesterday, today)
    .all<AttendanceRow>();

  const todayRow = results.find((r) => r.work_date === today);
  const previous = results.find((r) => r.work_date === yesterday);
  const stillOnYesterday =
    time < DAY_ENDS_AT && !todayRow?.login_time && !!previous?.login_time && !previous.logout_time;
  const row = stillOnYesterday ? previous : todayRow;
  return {
    workDate: stillOnYesterday ? yesterday : today,
    time,
    login: row?.login_time ?? null,
    logout: row?.logout_time ?? null,
  };
}

function readGps(value: unknown): GpsReading | null {
  if (typeof value !== "object" || value === null) return null;
  const { latitude, longitude, accuracy } = value as Record<string, unknown>;
  return typeof latitude === "number" && typeof longitude === "number" && typeof accuracy === "number" && accuracy >= 0
    ? { latitude, longitude, accuracy }
    : null;
}

export const staffApi = {
  async staffSignIn(ctx: Context, input: Input) {
    const key = readPasswordKey(input.key);
    const wrong = "Phone number or password is wrong.";
    const employee = await employeeByPhone(ctx.db, input);
    if (!employee) throw new UserError(wrong);
    await checkPassword(ctx.db, `staff:${employee.id}`, key, wrong);
    ctx.setCookie(await startSession(ctx.db, "staff", `staff:${employee.id}`));
  },

  /** First-time login. Works only for a phone number and name the office has already registered. */
  async staffSetPassword(ctx: Context, input: Input) {
    const key = readPasswordKey(input.key);
    const employee = await employeeByPhone(ctx.db, input);
    if (!employee || !nameMatches(text(input, "name"), employee.name)) {
      throw new UserError("This phone number and name are not registered. Please ask the office to add you.");
    }
    const { salt, hash } = await newCredentials(key);
    const added = await ctx.db
      .prepare("INSERT INTO accounts (id, salt, password_hash) VALUES (?, ?, ?) ON CONFLICT DO NOTHING RETURNING id")
      .bind(`staff:${employee.id}`, salt, hash)
      .first();
    if (!added) throw new UserError("A password is already set for this number. Sign in, or ask the office to reset it.");
    ctx.setCookie(await startSession(ctx.db, "staff", `staff:${employee.id}`));
  },

  async staffSignOut(ctx: Context) {
    ctx.setCookie(await endSession(ctx.db, ctx.request, "staff"));
  },

  /** What the check-in screen shows, or null when nobody is signed in. */
  async staffToday(ctx: Context) {
    const staff = await currentStaff(ctx);
    if (!staff) return null;
    const [day, settings] = await Promise.all([
      currentDay(ctx.db, staff.id),
      ctx.db.prepare("SELECT checkin_mode FROM settings").first<Pick<AttendanceSettings, "checkin_mode">>(),
    ]);
    return { name: staff.name, ...day, checkinMode: settings!.checkin_mode };
  },

  async staffPunch(ctx: Context, input: Input): Promise<{ ok: boolean; message: string }> {
    const { db } = ctx;
    const kind = oneOf(input, "kind", ["in", "out"] as const);
    const staff = await currentStaff(ctx);
    if (!staff) return { ok: false, message: "Please sign in again." };

    const [day, settings, locations] = await Promise.all([
      currentDay(db, staff.id),
      db.prepare("SELECT checkin_mode FROM settings").first<Pick<AttendanceSettings, "checkin_mode">>(),
      db.prepare("SELECT * FROM work_locations").all<WorkLocation>(),
    ]);
    if (kind === "in" && day.login) return { ok: false, message: `You already checked in at ${day.login}.` };
    if (kind === "out" && !day.login) return { ok: false, message: "You have not checked in today." };

    const qr = typeof input.qr === "string" ? input.qr : null;
    const check = verifyPresence(settings!.checkin_mode, locations.results, readGps(input.gps), qr);
    if (!check.ok) return check;

    const now = new Date().toISOString();
    const save =
      kind === "in"
        ? db
            .prepare(
              `INSERT INTO attendance (employee_id, work_date, login_time, updated_at) VALUES (?1, ?2, ?3, ?4)
               ON CONFLICT DO UPDATE SET login_time = ?3, updated_by = NULL, updated_at = ?4 WHERE login_time IS NULL`
            )
            .bind(staff.id, day.workDate, day.time, now)
        : db
            .prepare(
              "UPDATE attendance SET logout_time = ?3, updated_by = NULL, updated_at = ?4 WHERE employee_id = ?1 AND work_date = ?2"
            )
            .bind(staff.id, day.workDate, day.time, now);
    await db.batch([
      save,
      db
        .prepare(
          `INSERT INTO attendance_punches (employee_id, work_date, kind, method, location_name, distance_m, punched_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(staff.id, day.workDate, kind, check.method, check.locationName, check.distance, now),
    ]);
    return { ok: true, message: `Checked ${kind} at ${day.time}, ${check.locationName}.` };
  },

  /** One month of the signed-in person's own record, or null when nobody is signed in. */
  async staffMonth(ctx: Context, input: Input) {
    const month = String(input.month);
    if (!isValidMonth(month)) throw new UserError("Choose a valid month.");
    const staff = await currentStaff(ctx);
    if (!staff) return null;
    const [settings, holidays, punches] = await ctx.db.batch([
      ctx.db.prepare("SELECT * FROM settings"),
      ctx.db.prepare("SELECT * FROM holidays WHERE holiday_date BETWEEN ?1 || '-01' AND ?1 || '-31'").bind(month),
      ctx.db
        .prepare(
          `SELECT employee_id, work_date, login_time, logout_time FROM attendance
           WHERE employee_id = ?2 AND work_date BETWEEN ?1 || '-01' AND ?1 || '-31'`
        )
        .bind(month, staff.id),
    ]);
    return {
      employee: staff,
      settings: settings.results[0] as AttendanceSettings,
      holidays: holidays.results as Holiday[],
      punches: punches.results as AttendanceRow[],
    };
  },
};
