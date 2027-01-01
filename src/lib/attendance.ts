import type { AttendanceRow, AttendanceSettings, Employee, Holiday } from "./types";

/** X present, / half day, A absent, WH weekly off, HWP/HOP holiday with/without pay, - not employed */
export type DayRemark = "X" | "/" | "A" | "WH" | "HWP" | "HOP" | "-" | "";

type Punch = Pick<AttendanceRow, "work_date" | "login_time" | "logout_time">;

export interface ReportDay {
  date: string;
  shift: string;
  login: string | null;
  logout: string | null;
  workedMinutes: number | null;
  lateMinutes: number;
  remark: DayRemark;
}

export interface MonthSummary {
  days: ReportDay[];
  weeklyOff: number;
  holidays: number;
  present: number;
  absent: number;
  lateMinutes: number;
  /** days marked absent only because one of the two punches is missing */
  missingPunch: number;
  unpaidHolidays: number;
  notEmployed: number;
}

/** Today's date at the factory, whatever timezone the server runs in. */
export function todayInIndia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

/** Current factory clock time as HH:MM. */
export function timeInIndia(): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
}

export function isValidDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidMonth(value: string | undefined): value is string {
  return !!value && isValidDate(`${value}-01`);
}

export function monthDates(month: string): string[] {
  const [year, m] = month.split("-").map(Number);
  const count = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

export function isEmployedOn(employee: Pick<Employee, "joined_on" | "left_on">, date: string): boolean {
  return (!employee.joined_on || employee.joined_on <= date) && (!employee.left_on || employee.left_on >= date);
}

export function isEmployedInMonth(employee: Pick<Employee, "joined_on" | "left_on">, month: string): boolean {
  const dates = monthDates(month);
  return (
    (!employee.joined_on || employee.joined_on <= dates[dates.length - 1]) &&
    (!employee.left_on || employee.left_on >= dates[0])
  );
}

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function formatMinutes(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** 2026-08-01 -> 01/08/2026 */
export function formatReportDate(date: string): string {
  return date.split("-").reverse().join("/");
}

export function minutesLate(
  login: string,
  employee: Pick<Employee, "shift_start">,
  settings: Pick<AttendanceSettings, "shift_start" | "grace_minutes">
): number {
  const late = toMinutes(login) - toMinutes(employee.shift_start ?? settings.shift_start);
  return late > settings.grace_minutes ? late : 0;
}

function buildDay(
  date: string,
  employee: Pick<Employee, "joined_on" | "left_on" | "shift_start">,
  punch: Punch | undefined,
  holiday: Holiday | undefined,
  settings: AttendanceSettings,
  today: string
): ReportDay {
  const login = punch?.login_time?.slice(0, 5) ?? null;
  const logout = punch?.logout_time?.slice(0, 5) ?? null;
  const isWeeklyOff = new Date(`${date}T00:00:00Z`).getUTCDay() === settings.weekly_off_day;

  let workedMinutes: number | null = null;
  if (login && logout) {
    workedMinutes = toMinutes(logout) - toMinutes(login);
    if (workedMinutes < 0) workedMinutes += 24 * 60; // left after midnight
  }

  let remark: DayRemark;
  if (!isEmployedOn(employee, date)) remark = "-";
  else if (holiday) remark = holiday.paid ? "HWP" : "HOP";
  else if (isWeeklyOff) remark = "WH";
  else if (date > today || (date === today && workedMinutes === null)) remark = "";
  else if (workedMinutes === null) remark = "A";
  else if (workedMinutes >= settings.full_day_hours * 60) remark = "X";
  else if (workedMinutes >= settings.half_day_hours * 60) remark = "/";
  else remark = "A";

  const lateMinutes = login && (remark === "X" || remark === "/") ? minutesLate(login, employee, settings) : 0;

  return {
    date,
    shift: isWeeklyOff ? "WH" : settings.shift_name,
    login,
    logout,
    workedMinutes,
    lateMinutes,
    remark,
  };
}

export function summarizeMonth(
  month: string,
  employee: Pick<Employee, "joined_on" | "left_on" | "shift_start">,
  punches: Punch[],
  holidays: Holiday[],
  settings: AttendanceSettings,
  today: string
): MonthSummary {
  const punchByDate = new Map(punches.map((p) => [p.work_date, p]));
  const holidayByDate = new Map(holidays.map((h) => [h.holiday_date, h]));
  const days = monthDates(month).map((date) =>
    buildDay(date, employee, punchByDate.get(date), holidayByDate.get(date), settings, today)
  );
  const count = (...remarks: DayRemark[]) => days.filter((d) => remarks.includes(d.remark)).length;

  return {
    days,
    weeklyOff: count("WH"),
    holidays: count("HWP", "HOP"),
    present: count("X") + count("/") / 2,
    absent: count("A") + count("/") / 2,
    lateMinutes: days.reduce((sum, d) => sum + d.lateMinutes, 0),
    missingPunch: days.filter((d) => d.remark === "A" && !!d.login !== !!d.logout).length,
    unpaidHolidays: count("HOP"),
    notEmployed: count("-"),
  };
}

export function lateDeduction(
  monthlySalary: number,
  lateMinutes: number,
  settings: Pick<AttendanceSettings, "salary_days" | "salary_hours_per_day">
) {
  const perDay = monthlySalary / settings.salary_days;
  const perHour = perDay / settings.salary_hours_per_day;
  const perMinute = perHour / 60;
  return { perDay, perHour, perMinute, amount: perMinute * lateMinutes };
}

/**
 * Month's pay: full salary less a day's pay per absent day / unpaid holiday, less the late deduction.
 * Weekly offs and paid holidays are paid. Someone who joined or left mid-month is paid for their days only.
 */
export function calculateSalary(
  monthlySalary: number,
  summary: MonthSummary,
  settings: Pick<AttendanceSettings, "salary_days" | "salary_hours_per_day">
) {
  const { perDay, amount } = lateDeduction(monthlySalary, summary.lateMinutes, settings);
  const base =
    summary.notEmployed > 0
      ? Math.min(monthlySalary, (summary.days.length - summary.notEmployed) * perDay)
      : monthlySalary;
  const unpaidDays = summary.absent + summary.unpaidHolidays;
  const absentAmount = Math.min(base, unpaidDays * perDay);
  const lateAmount = Math.min(base - absentAmount, Math.round(amount));
  return { perDay, base, unpaidDays, absentAmount, lateAmount, net: Math.round(base - absentAmount - lateAmount) };
}

/** Full months of service from joining up to a date; the month counts once its joining day is reached. */
export function completedMonths(joinedOn: string, onDate: string): number {
  const [y1, m1, d1] = joinedOn.split("-").map(Number);
  const [y2, m2, d2] = onDate.split("-").map(Number);
  return Math.max(0, (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0));
}

const FULL_BONUS_MONTHS = 24;
const FULL_BONUS_SALARIES = 2;

/** Diwali bonus: 2 months' salary from 2 years of service, before that in proportion to completed months. */
export function calculateBonus(monthlySalary: number, joinedOn: string, onDate: string) {
  const months = completedMonths(joinedOn, onDate);
  const salaries = (FULL_BONUS_SALARIES * Math.min(months, FULL_BONUS_MONTHS)) / FULL_BONUS_MONTHS;
  return { months, full: months >= FULL_BONUS_MONTHS, amount: Math.round(monthlySalary * salaries) };
}
