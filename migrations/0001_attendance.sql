-- Cloudflare D1 (SQLite). Dates are YYYY-MM-DD and times HH:MM, factory (India) time.
-- Present/absent/late/salary figures are computed in src/lib/attendance.ts, never stored.
CREATE TABLE companies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  address TEXT NOT NULL DEFAULT ''
);
INSERT INTO companies (id, name) VALUES ('shree-sai', 'Shree Sai'), ('sun-sai', 'Sun Sai');

CREATE TABLE employees (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies (id),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT UNIQUE,
  department TEXT NOT NULL,
  designation TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
  monthly_salary REAL NOT NULL CHECK (monthly_salary >= 0),
  shift_start TEXT, -- empty = the default start time
  joined_on TEXT,
  left_on TEXT
);

CREATE TABLE attendance (
  employee_id TEXT NOT NULL REFERENCES employees (id),
  work_date TEXT NOT NULL,
  login_time TEXT,
  logout_time TEXT,
  updated_by TEXT, -- office login that typed it in; null = the person's own check-in
  updated_at TEXT NOT NULL,
  PRIMARY KEY (employee_id, work_date)
) WITHOUT ROWID;
CREATE INDEX attendance_work_date ON attendance (work_date);

-- how each self check-in was verified; exact coordinates are not kept
CREATE TABLE attendance_punches (
  id INTEGER PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees (id),
  work_date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('in', 'out')),
  method TEXT NOT NULL CHECK (method IN ('gps', 'qr', 'gps_and_qr')),
  location_name TEXT NOT NULL,
  distance_m INTEGER,
  punched_at TEXT NOT NULL
);
CREATE INDEX attendance_punches_work_date ON attendance_punches (work_date);

CREATE TABLE holidays (
  holiday_date TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  paid INTEGER NOT NULL CHECK (paid IN (0, 1))
);

CREATE TABLE work_locations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  radius_m INTEGER NOT NULL CHECK (radius_m BETWEEN 10 AND 50),
  qr_token TEXT NOT NULL UNIQUE
);

-- exactly one row
CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  shift_name TEXT NOT NULL DEFAULT 'H1',
  shift_start TEXT NOT NULL DEFAULT '09:00',
  grace_minutes INTEGER NOT NULL DEFAULT 0 CHECK (grace_minutes >= 0),
  full_day_hours REAL NOT NULL DEFAULT 8 CHECK (full_day_hours > 0),
  half_day_hours REAL NOT NULL DEFAULT 4 CHECK (half_day_hours > 0),
  weekly_off_day INTEGER NOT NULL DEFAULT 0 CHECK (weekly_off_day BETWEEN 0 AND 6),
  salary_days INTEGER NOT NULL DEFAULT 30 CHECK (salary_days > 0),
  salary_hours_per_day REAL NOT NULL DEFAULT 12 CHECK (salary_hours_per_day > 0),
  checkin_mode TEXT NOT NULL DEFAULT 'gps_and_qr' CHECK (checkin_mode IN ('gps', 'qr', 'gps_or_qr', 'gps_and_qr')),
  CHECK (half_day_hours <= full_day_hours)
);
INSERT INTO settings (id) VALUES (1);

-- Sign-ins. id is 'office:<email>' (sees everything) or 'staff:<employee id>' (sees only their own record).
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE INDEX sessions_account ON sessions (account_id);

-- One-time codes for creating the first office login, or getting back in. Only the SHA-256 is stored.
CREATE TABLE setup_codes (
  code_hash TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL
);
