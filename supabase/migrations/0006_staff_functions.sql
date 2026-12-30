-- The app is a set of static files, so every staff rule is enforced here.
-- Staff have no database access of their own: the functions below are all the
-- public key can call, and each one works only for the holder of a session token.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- internal: the employee a session token belongs to, or null
create or replace function public.staff_session_employee(p_token text)
returns uuid language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select e.id
  from staff_sessions s join employees e on e.id = s.employee_id
  where s.token_hash = encode(digest(p_token, 'sha256'), 'hex')
    and s.expires_at > now()
    and (e.joined_on is null or e.joined_on <= (now() at time zone 'Asia/Kolkata')::date)
    and (e.left_on is null or e.left_on >= (now() at time zone 'Asia/Kolkata')::date);
$$;

-- internal: the employee working today with this phone number
create or replace function public.staff_by_phone(p_phone text)
returns public.employees language sql stable security definer set search_path = public, pg_temp as $$
  select * from employees
  where phone = p_phone
    and (joined_on is null or joined_on <= (now() at time zone 'Asia/Kolkata')::date)
    and (left_on is null or left_on >= (now() at time zone 'Asia/Kolkata')::date);
$$;

-- internal: starts a 90-day session and returns its token; only the hash is stored
create or replace function public.staff_new_session(p_employee uuid)
returns text language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_token text := encode(gen_random_bytes(32), 'hex');
begin
  delete from staff_sessions where expires_at < now();
  insert into staff_sessions (token_hash, employee_id, expires_at)
  values (encode(digest(v_token, 'sha256'), 'hex'), p_employee, now() + interval '90 days');
  return v_token;
end $$;

-- internal: the attendance day someone is on now. Before 6 AM an open shift from yesterday is still current.
create or replace function public.staff_current_day(p_employee uuid, out work_date date, out login time, out logout time)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_now timestamp := now() at time zone 'Asia/Kolkata';
  v_previous attendance;
begin
  work_date := v_now::date;
  select a.login_time, a.logout_time into login, logout
  from attendance a where a.employee_id = p_employee and a.work_date = v_now::date;
  if v_now::time < '06:00' and login is null then
    select * into v_previous from attendance a where a.employee_id = p_employee and a.work_date = v_now::date - 1;
    if v_previous.login_time is not null and v_previous.logout_time is null then
      work_date := v_previous.work_date;
      login := v_previous.login_time;
      logout := null;
    end if;
  end if;
end $$;

create or replace function public.staff_sign_in(p_phone text, p_password text)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  v_employee employees := staff_by_phone(p_phone);
  v_login staff_logins;
  v_attempts integer;
  c_wrong constant jsonb := '{"error": "Phone number or password is wrong."}';
  c_locked constant jsonb := '{"error": "Too many wrong tries. Wait 15 minutes, or ask the office to reset your password."}';
begin
  -- the row lock makes parallel guesses wait their turn, so each one is counted
  select * into v_login from staff_logins where employee_id = v_employee.id for update;
  if v_login.employee_id is null then return c_wrong; end if;
  if v_login.locked_until > now() then return c_locked; end if;

  if v_login.password_hash = crypt(p_password, v_login.password_hash) then
    update staff_logins set failed_attempts = 0, locked_until = null where employee_id = v_employee.id;
    return jsonb_build_object('token', staff_new_session(v_employee.id));
  end if;

  v_attempts := case when v_login.locked_until is null then v_login.failed_attempts + 1 else 1 end;
  update staff_logins
  set failed_attempts = v_attempts,
      locked_until = case when v_attempts >= 5 then now() + interval '15 minutes' end
  where employee_id = v_employee.id;
  return case when v_attempts >= 5 then c_locked else c_wrong end;
end $$;

-- First-time login. Works only for a phone number and name the office has already registered.
create or replace function public.staff_set_password(p_phone text, p_name text, p_password text)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
declare
  v_employee employees := staff_by_phone(p_phone);
  v_typed text := lower(regexp_replace(p_name, '[[:space:][:punct:][:digit:]]', '', 'g'));
  v_registered text := lower(regexp_replace(v_employee.name, '[[:space:][:punct:][:digit:]]', '', 'g'));
begin
  if length(coalesce(p_password, '')) < 4 then
    return '{"error": "Password needs at least 4 characters."}';
  end if;
  if octet_length(p_password) > 72 then return '{"error": "Password is too long."}'; end if;

  -- forgiving match, so "Mahenthiran" is accepted for "G.MAHENTHIRAN"
  if v_employee.id is null or not coalesce(
       (v_typed <> '' and v_typed = v_registered) or (length(v_typed) >= 3 and position(v_typed in v_registered) > 0), false)
  then
    return '{"error": "This phone number and name are not registered. Please ask the office to add you."}';
  end if;

  insert into staff_logins (employee_id, password_hash)
  values (v_employee.id, crypt(p_password, gen_salt('bf', 10)))
  on conflict (employee_id) do nothing;
  if not found then
    return '{"error": "A password is already set for this number. Sign in, or ask the office to reset it."}';
  end if;
  return jsonb_build_object('token', staff_new_session(v_employee.id));
end $$;

create or replace function public.staff_sign_out(p_token text)
returns void language sql volatile security definer set search_path = public, extensions, pg_temp as $$
  delete from staff_sessions where token_hash = encode(digest(p_token, 'sha256'), 'hex');
$$;

-- What the check-in screen shows; null when not signed in.
create or replace function public.staff_today(p_token text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'name', e.name,
    'work_date', d.work_date,
    'time', to_char(now() at time zone 'Asia/Kolkata', 'HH24:MI'),
    'login', to_char(d.login, 'HH24:MI'),
    'logout', to_char(d.logout, 'HH24:MI'),
    'checkin_mode', s.checkin_mode)
  from employees e
  cross join lateral staff_current_day(e.id) d
  join attendance_settings s on s.id = 1
  where e.id = staff_session_employee(p_token);
$$;

create or replace function public.staff_punch(
  p_token text, p_kind text, p_latitude double precision, p_longitude double precision,
  p_accuracy double precision, p_qr text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_employee uuid := staff_session_employee(p_token);
  v_time time := date_trunc('minute', now() at time zone 'Asia/Kolkata')::time;
  v_clock text := to_char(now() at time zone 'Asia/Kolkata', 'HH24:MI');
  v_mode text;
  v_day record;
  v_place work_locations;
  v_qr_place work_locations;
  v_place_id uuid;
  v_distance integer;
  v_method text;
begin
  if v_employee is null then return '{"ok": false, "message": "Please sign in again."}'; end if;
  if p_kind is null or p_kind not in ('in', 'out') then raise exception 'invalid kind'; end if;

  -- one punch at a time per person
  perform pg_advisory_xact_lock(hashtext(v_employee::text));
  select checkin_mode into v_mode from attendance_settings where id = 1;
  select * into v_day from staff_current_day(v_employee);

  if p_kind = 'in' and v_day.login is not null then
    return jsonb_build_object('ok', false, 'message', format('You already checked in at %s.', to_char(v_day.login, 'HH24:MI')));
  end if;
  if p_kind = 'out' and v_day.login is null then
    return '{"ok": false, "message": "You have not checked in today."}';
  end if;
  if not exists (select 1 from work_locations) then
    return '{"ok": false, "message": "No work location is set up yet. Please tell the office."}';
  end if;

  select * into v_qr_place from work_locations where qr_token::text = lower(p_qr);

  if v_qr_place.id is not null and v_mode in ('qr', 'gps_or_qr') then
    v_place := v_qr_place;
    v_method := 'qr';
  elsif v_mode = 'qr' or (v_mode = 'gps_and_qr' and v_qr_place.id is null) then
    return '{"ok": false, "message": "Scan the QR code at the factory with your phone camera, then try again."}';
  else
    if p_latitude is null or p_longitude is null or p_accuracy is null
       or not (p_latitude between -90 and 90 and p_longitude between -180 and 180 and p_accuracy >= 0) then
      return '{"ok": false, "message": "Your location is needed. Turn on GPS and allow location, then try again."}';
    end if;
    -- readings vaguer than the largest allowed distance can't show that someone is at the gate
    if p_accuracy > 50 then
      return '{"ok": false, "message": "GPS signal is weak. Move near a window or outside and try again."}';
    end if;

    select n.id, n.distance into v_place_id, v_distance
    from (
      select l.id, l.radius_m, round(2 * 6371000 * asin(least(1, sqrt(
               sin(radians(l.latitude - p_latitude) / 2) ^ 2
               + cos(radians(p_latitude)) * cos(radians(l.latitude)) * sin(radians(l.longitude - p_longitude) / 2) ^ 2
             ))))::integer as distance
      from work_locations l
      where v_qr_place.id is null or l.id = v_qr_place.id
    ) n
    order by n.distance - n.radius_m
    limit 1;
    select * into v_place from work_locations where id = v_place_id;

    if v_distance > v_place.radius_m then
      return jsonb_build_object('ok', false, 'message',
        format('You are %s m from %s. Come closer and try again.', v_distance, v_place.name));
    end if;
    v_method := case when v_qr_place.id is null then 'gps' else 'gps_and_qr' end;
  end if;

  if p_kind = 'in' then
    insert into attendance (employee_id, work_date, login_time) values (v_employee, v_day.work_date, v_time)
    on conflict (employee_id, work_date) do update
      set login_time = excluded.login_time, updated_by = null, updated_at = now();
  else
    update attendance set logout_time = v_time, updated_by = null, updated_at = now()
    where employee_id = v_employee and work_date = v_day.work_date;
  end if;

  insert into attendance_punches (employee_id, work_date, kind, method, location_name, distance_m)
  values (v_employee, v_day.work_date, p_kind, v_method, v_place.name, v_distance);

  return jsonb_build_object('ok', true, 'message', format('Checked %s at %s, %s.', p_kind, v_clock, v_place.name));
end $$;

-- One month of the signed-in person's own record. There is no way to ask for anyone else's.
create or replace function public.staff_month(p_token text, p_month date)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with month as (
    select date_trunc('month', p_month)::date as first, (date_trunc('month', p_month) + interval '1 month')::date as next
  )
  select jsonb_build_object(
    'employee', jsonb_build_object('name', e.name, 'monthly_salary', e.monthly_salary, 'shift_start', e.shift_start,
                                   'joined_on', e.joined_on, 'left_on', e.left_on),
    'settings', (select to_jsonb(s) from attendance_settings s where s.id = 1),
    'holidays', (select coalesce(jsonb_agg(h), '[]') from holidays h
                 where h.holiday_date >= m.first and h.holiday_date < m.next),
    'punches', (select coalesce(jsonb_agg(jsonb_build_object('work_date', a.work_date, 'login_time', a.login_time,
                                                             'logout_time', a.logout_time)), '[]')
                from attendance a where a.employee_id = e.id and a.work_date >= m.first and a.work_date < m.next))
  from employees e cross join month m
  where e.id = staff_session_employee(p_token);
$$;

-- Office only: who has set a password, and resetting it (which also signs the person out).
create or replace function public.staff_login_ids()
returns setof uuid language sql stable security definer set search_path = public, pg_temp as $$
  select employee_id from staff_logins;
$$;

create or replace function public.reset_staff_login(p_employee uuid)
returns void language sql volatile security definer set search_path = public, pg_temp as $$
  delete from staff_logins where employee_id = p_employee;
$$;

revoke execute on function
  public.staff_session_employee(text), public.staff_by_phone(text), public.staff_new_session(uuid),
  public.staff_current_day(uuid)
from public, anon, authenticated;

revoke execute on function public.staff_login_ids(), public.reset_staff_login(uuid) from public, anon;
grant execute on function public.staff_login_ids(), public.reset_staff_login(uuid) to authenticated;

grant execute on function
  public.staff_sign_in(text, text), public.staff_set_password(text, text, text), public.staff_sign_out(text),
  public.staff_today(text), public.staff_month(text, date),
  public.staff_punch(text, text, double precision, double precision, double precision, text)
to anon, authenticated;
