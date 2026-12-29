-- Each person can start at their own time; empty means the default in attendance_settings.
alter table public.employees add column if not exists shift_start time;
