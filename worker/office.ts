import type { D1Database } from "@cloudflare/workers-types";
import { isValidDate, isValidMonth } from "../src/lib/attendance";
import { CHECKIN_MODES, normalizePhone } from "../src/lib/checkin";
import type {
  AttendancePunch,
  AttendanceRow,
  AttendanceSettings,
  Company,
  Employee,
  Holiday,
  WorkLocation,
} from "../src/lib/types";
import { checkPassword, endSession, newCredentials, readPasswordKey, sha256, startSession } from "./auth";
import { number, oneOf, optionalText, text, time, UserError, type Input } from "./http";
import type { Context } from "./index";

const all = async <T>(db: D1Database, sql: string, ...values: unknown[]) =>
  (await db.prepare(sql).bind(...values).all<T>()).results;
const getSettings = async (db: D1Database) => (await db.prepare("SELECT * FROM settings").first<AttendanceSettings>())!;
const getCompanies = (db: D1Database) => all<Company>(db, "SELECT * FROM companies ORDER BY name");
const getEmployees = (db: D1Database) => all<Employee>(db, "SELECT * FROM employees ORDER BY code");

function readEmail(input: Input) {
  const email = text(input, "email").toLowerCase();
  if (!/^\S+@\S+$/.test(email)) throw new UserError("Enter a valid email.");
  return email;
}

function readDate(value: unknown): string {
  if (typeof value !== "string" || !isValidDate(value)) throw new UserError("Enter a valid date.");
  return value;
}

/** Creates the login, or gives an existing one a new password and signs it out everywhere. */
async function saveOfficeAccount(db: D1Database, email: string, key: string) {
  const { salt, hash } = await newCredentials(key);
  return [
    db
      .prepare(
        `INSERT INTO accounts (id, salt, password_hash) VALUES (?1, ?2, ?3)
         ON CONFLICT DO UPDATE SET salt = ?2, password_hash = ?3, failed_attempts = 0, locked_until = NULL`
      )
      .bind(`office:${email}`, salt, hash),
    db.prepare("DELETE FROM sessions WHERE account_id = ?").bind(`office:${email}`),
  ];
}

/** The only office calls that work before signing in. */
export const officeSignInApi = {
  async officeSignIn(ctx: Context, input: Input) {
    const email = readEmail(input);
    await checkPassword(ctx.db, `office:${email}`, readPasswordKey(input.key), "Email or password is wrong.");
    ctx.setCookie(await startSession(ctx.db, "office", `office:${email}`));
  },

  /** Creates the first office login (or replaces a forgotten password) with a one-time code. */
  async officeSetup(ctx: Context, input: Input) {
    const codeHash = await sha256(text(input, "code").toUpperCase().replace(/[^A-Z0-9]/g, ""));
    const email = readEmail(input);
    const key = readPasswordKey(input.key);
    const used = await ctx.db
      .prepare("DELETE FROM setup_codes WHERE code_hash = ? AND expires_at > ? RETURNING code_hash")
      .bind(codeHash, new Date().toISOString())
      .first();
    if (!used) throw new UserError("This setup code is wrong, used or expired.");
    await ctx.db.batch(await saveOfficeAccount(ctx.db, email, key));
    ctx.setCookie(await startSession(ctx.db, "office", `office:${email}`));
  },

  async officeSignOut(ctx: Context) {
    ctx.setCookie(await endSession(ctx.db, ctx.request, "office"));
  },
};

/** Everything here needs an office login; worker/index.ts checks it before any of these run. */
export const officeApi = {
  async dailyAttendance({ db }: Context, input: Input) {
    const date = readDate(input.date);
    const [employees, attendance, punches, settings, companies] = await Promise.all([
      getEmployees(db),
      all<AttendanceRow>(db, "SELECT employee_id, work_date, login_time, logout_time FROM attendance WHERE work_date = ?", date),
      all<AttendancePunch>(db, "SELECT * FROM attendance_punches WHERE work_date = ? ORDER BY id", date),
      getSettings(db),
      getCompanies(db),
    ]);
    return { employees, attendance, punches, settings, companies };
  },

  async saveAttendance({ db, office }: Context, input: Input) {
    const date = readDate(input.date);
    if (!Array.isArray(input.rows) || input.rows.length > 1000) throw new UserError("Nothing to save.");
    const rows = (input.rows as Input[]).map((r) => ({
      id: text(r, "employee_id"),
      login: r.login ? time(r.login) : null,
      logout: r.logout ? time(r.logout) : null,
    }));
    await db
      .prepare(
        `INSERT INTO attendance (employee_id, work_date, login_time, logout_time, updated_by, updated_at)
         SELECT value ->> 'id', ?2, value ->> 'login', value ->> 'logout', ?3, ?4 FROM json_each(?1) WHERE true
         ON CONFLICT DO UPDATE SET login_time = excluded.login_time, logout_time = excluded.logout_time,
           updated_by = excluded.updated_by, updated_at = excluded.updated_at`
      )
      .bind(JSON.stringify(rows), date, office, new Date().toISOString())
      .run();
  },

  /** Raw rows for the monthly reports; the figures are worked out in the browser (src/lib/attendance.ts). */
  async monthReport({ db }: Context, input: Input) {
    const month = String(input.month);
    if (!isValidMonth(month)) throw new UserError("Choose a valid month.");
    const [settings, employees, holidays, companies, punches] = await Promise.all([
      getSettings(db),
      getEmployees(db),
      all<Holiday>(db, "SELECT * FROM holidays WHERE holiday_date BETWEEN ?1 || '-01' AND ?1 || '-31'", month),
      getCompanies(db),
      all<AttendanceRow>(
        db,
        `SELECT employee_id, work_date, login_time, logout_time FROM attendance
         WHERE work_date BETWEEN ?1 || '-01' AND ?1 || '-31'`,
        month
      ),
    ]);
    return { settings, employees, holidays, companies, punches };
  },

  async employees({ db }: Context) {
    const [employees, settings, companies, logins] = await Promise.all([
      getEmployees(db),
      getSettings(db),
      getCompanies(db),
      all<{ id: string }>(db, "SELECT substr(id, 7) AS id FROM accounts WHERE id LIKE 'staff:%'"),
    ]);
    return { employees, settings, companies, logins: logins.map((l) => l.id) };
  },

  async saveEmployee({ db }: Context, input: Input) {
    const typedPhone = optionalText(input, "phone");
    const phone = typedPhone && normalizePhone(typedPhone);
    if (typedPhone && !phone) throw new UserError("Enter a 10-digit mobile number.");
    const code = text(input, "code", 30);
    const joined = input.joined_on ? readDate(input.joined_on) : null;
    const left = input.left_on ? readDate(input.left_on) : null;
    if (joined && left && left < joined) throw new UserError("The last working day is before the joining date.");

    const id = optionalText(input, "id");
    const values = [
      text(input, "company_id"),
      code,
      text(input, "name"),
      phone,
      text(input, "department"),
      text(input, "designation"),
      oneOf(input, "gender", ["MALE", "FEMALE", "OTHER"] as const),
      number(input, "monthly_salary", 0, 100_000_000),
      input.shift_start ? time(input.shift_start) : null,
      joined,
      left,
    ];
    try {
      if (id) {
        await db.batch([
          // The phone number is part of the password hash (src/lib/password.ts), so a new one needs a new password.
          db
            .prepare(
              "DELETE FROM accounts WHERE id = 'staff:' || ?1 AND EXISTS (SELECT 1 FROM employees WHERE id = ?1 AND phone IS NOT ?2)"
            )
            .bind(id, phone),
          db
            .prepare(
              `UPDATE employees SET company_id = ?, code = ?, name = ?, phone = ?, department = ?, designation = ?,
                 gender = ?, monthly_salary = ?, shift_start = ?, joined_on = ?, left_on = ? WHERE id = ?`
            )
            .bind(...values, id),
        ]);
      } else {
        await db
          .prepare(
            `INSERT INTO employees (company_id, code, name, phone, department, designation, gender, monthly_salary,
               shift_start, joined_on, left_on, id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(...values, crypto.randomUUID())
          .run();
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      if (message.includes("employees.phone")) throw new UserError("That phone number belongs to another employee.");
      if (message.includes("employees.code")) throw new UserError(`Employee code ${code} is already used.`);
      throw e;
    }
  },

  /** Removes the login, signing the person out; they can then set a new password from the check-in page. */
  async resetStaffLogin({ db }: Context, input: Input) {
    await db.prepare("DELETE FROM accounts WHERE id = ?").bind(`staff:${text(input, "id")}`).run();
  },

  async settings({ db, office }: Context) {
    const [settings, companies, holidays, logins] = await Promise.all([
      getSettings(db),
      getCompanies(db),
      all<Holiday>(db, "SELECT * FROM holidays ORDER BY holiday_date DESC"),
      all<{ email: string }>(db, "SELECT substr(id, 8) AS email FROM accounts WHERE id LIKE 'office:%' ORDER BY id"),
    ]);
    return { settings, companies, holidays, officeLogins: logins.map((l) => l.email), me: office };
  },

  async saveSettings({ db }: Context, input: Input) {
    const full = number(input, "full_day_hours", 0.25, 24);
    const half = number(input, "half_day_hours", 0.25, 24);
    if (half > full) throw new UserError("Hours for half day can't be more than hours for full day.");
    await db
      .prepare(
        `UPDATE settings SET shift_name = ?, shift_start = ?, grace_minutes = ?, full_day_hours = ?, half_day_hours = ?,
           weekly_off_day = ?, salary_days = ?, salary_hours_per_day = ?`
      )
      .bind(
        text(input, "shift_name", 20),
        time(input.shift_start),
        Math.round(number(input, "grace_minutes", 0, 600)),
        full,
        half,
        Math.round(number(input, "weekly_off_day", 0, 6)),
        Math.round(number(input, "salary_days", 1, 31)),
        number(input, "salary_hours_per_day", 0.25, 24)
      )
      .run();
  },

  async saveCompany({ db }: Context, input: Input) {
    await db
      .prepare("UPDATE companies SET name = ?, address = ? WHERE id = ?")
      .bind(text(input, "name"), optionalText(input, "address", 500) ?? "", text(input, "id"))
      .run();
  },

  async saveHoliday({ db }: Context, input: Input) {
    await db
      .prepare("INSERT INTO holidays (holiday_date, name, paid) VALUES (?1, ?2, ?3) ON CONFLICT DO UPDATE SET name = ?2, paid = ?3")
      .bind(readDate(input.holiday_date), text(input, "name"), input.paid ? 1 : 0)
      .run();
  },

  async deleteHoliday({ db }: Context, input: Input) {
    await db.prepare("DELETE FROM holidays WHERE holiday_date = ?").bind(readDate(input.holiday_date)).run();
  },

  async saveOfficeLogin({ db }: Context, input: Input) {
    await db.batch(await saveOfficeAccount(db, readEmail(input), readPasswordKey(input.key)));
  },

  async deleteOfficeLogin({ db, office }: Context, input: Input) {
    const email = readEmail(input);
    if (email === office) throw new UserError("You can't remove the login you are using.");
    await db.prepare("DELETE FROM accounts WHERE id = ?").bind(`office:${email}`).run();
  },

  async checkinSetup({ db }: Context) {
    const [settings, locations] = await Promise.all([
      getSettings(db),
      all<WorkLocation>(db, "SELECT * FROM work_locations ORDER BY name"),
    ]);
    return { settings, locations };
  },

  async saveCheckinMode({ db }: Context, input: Input) {
    const mode = oneOf(input, "checkin_mode", CHECKIN_MODES.map((m) => m.value));
    await db.prepare("UPDATE settings SET checkin_mode = ?").bind(mode).run();
  },

  async addLocation({ db }: Context, input: Input) {
    await db
      .prepare("INSERT INTO work_locations (id, name, latitude, longitude, radius_m, qr_token) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(
        crypto.randomUUID(),
        text(input, "name"),
        number(input, "latitude", -90, 90),
        number(input, "longitude", -180, 180),
        Math.round(number(input, "radius_m", 10, 50)),
        crypto.randomUUID()
      )
      .run();
  },

  async deleteLocation({ db }: Context, input: Input) {
    await db.prepare("DELETE FROM work_locations WHERE id = ?").bind(text(input, "id")).run();
  },
};
