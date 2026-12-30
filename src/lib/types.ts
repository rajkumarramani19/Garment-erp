/** Rows of the attendance database (migrations/0001_attendance.sql) as the app sees them. */
export type CheckinMode = "gps" | "qr" | "gps_or_qr" | "gps_and_qr";

export interface Company {
  id: string;
  name: string;
  address: string;
}

export interface Employee {
  id: string;
  company_id: string;
  code: string;
  name: string;
  phone: string | null;
  department: string;
  designation: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  monthly_salary: number;
  shift_start: string | null;
  joined_on: string | null;
  left_on: string | null;
}

export interface AttendanceRow {
  employee_id: string;
  work_date: string;
  login_time: string | null;
  logout_time: string | null;
}

export interface AttendancePunch {
  employee_id: string;
  kind: "in" | "out";
  method: "gps" | "qr" | "gps_and_qr";
  location_name: string;
  distance_m: number | null;
}

export interface Holiday {
  holiday_date: string;
  name: string;
  paid: boolean;
}

export interface WorkLocation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radius_m: number;
  qr_token: string;
}

export interface AttendanceSettings {
  shift_name: string;
  shift_start: string;
  grace_minutes: number;
  full_day_hours: number;
  half_day_hours: number;
  weekly_off_day: number;
  salary_days: number;
  salary_hours_per_day: number;
  checkin_mode: CheckinMode;
}
