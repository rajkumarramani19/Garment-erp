import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { isEmployedOn, todayInIndia } from "@/lib/attendance";

const COOKIE = "staff_session";
const SESSION_DAYS = 90;
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scryptAsync(password, salt, 64)).toString("hex")}`;
}

async function passwordMatches(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(await scryptAsync(password, Buffer.from(salt, "hex"), 64), Buffer.from(hash, "hex"));
}

/** Checks a password, locking the login for a while after repeated failures. Returns an error message or null. */
export async function checkPassword(employeeId: string, password: string): Promise<string | null> {
  const wrong = "Phone number or password is wrong.";
  const locked = `Too many wrong tries. Wait ${LOCK_MINUTES} minutes, or ask the office to reset your password.`;
  const db = createAdminClient();
  const { data: login, error } = await db.from("staff_logins").select("*").eq("employee_id", employeeId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!login) return wrong;
  if (login.locked_until && new Date(login.locked_until) > new Date()) return locked;

  // Count the attempt before checking it; the failed_attempts filter stops parallel guesses sharing one count.
  const attempts = login.locked_until ? 1 : login.failed_attempts + 1;
  const lockedUntil = attempts >= MAX_ATTEMPTS ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null;
  const { data: counted, error: countError } = await db
    .from("staff_logins")
    .update({ failed_attempts: attempts, locked_until: lockedUntil })
    .eq("employee_id", employeeId)
    .eq("failed_attempts", login.failed_attempts)
    .select("employee_id");
  if (countError) throw new Error(countError.message);
  if (counted.length === 0) return "Please try again.";

  if (!(await passwordMatches(password, login.password_hash))) return lockedUntil ? locked : wrong;

  await db.from("staff_logins").update({ failed_attempts: 0, locked_until: null }).eq("employee_id", employeeId);
  return null;
}

export async function startStaffSession(employeeId: string) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const { error } = await createAdminClient()
    .from("staff_sessions")
    .insert({ token_hash: hashToken(token), employee_id: employeeId, expires_at: expires.toISOString() });
  if (error) throw new Error(error.message);

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/checkin",
    expires,
  });
}

export async function endStaffSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE)?.value;
  if (token) await createAdminClient().from("staff_sessions").delete().eq("token_hash", hashToken(token));
  cookieStore.delete({ name: COOKIE, path: "/checkin" });
}

/** The signed-in staff member. Only what the phone screen needs - never salary. */
export async function getStaff() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = createAdminClient();
  const { data: session, error } = await db
    .from("staff_sessions")
    .select("employee_id")
    .eq("token_hash", hashToken(token))
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!session) return null;

  const { data: employee, error: employeeError } = await db
    .from("employees")
    .select("id, name, joined_on, left_on, works_outside")
    .eq("id", session.employee_id)
    .maybeSingle();
  if (employeeError) throw new Error(employeeError.message);
  return employee && isEmployedOn(employee, todayInIndia())
    ? { id: employee.id, name: employee.name, worksOutside: employee.works_outside }
    : null;
}
