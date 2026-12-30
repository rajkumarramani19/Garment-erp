import { createClient } from "@/lib/supabase/client";
import { summarizeMonth, todayInIndia } from "@/lib/attendance";
import { normalizePhone, type GpsReading } from "@/lib/checkin";

// Staff never read tables. Each call hands the session token to a database function
// (supabase/migrations/0006_staff_functions.sql) that checks it and applies every rule.
const TOKEN_KEY = "staff_session";
const getToken = () => window.localStorage.getItem(TOKEN_KEY);

const checkinUrl = (data: FormData) => {
  const qr = String(data.get("qr") ?? "");
  return qr ? `/checkin?qr=${encodeURIComponent(qr)}` : "/checkin";
};

function keepSession(result: { token?: string; error?: string }) {
  if (!result.token) throw new Error(result.error ?? "Could not sign in. Please try again.");
  window.localStorage.setItem(TOKEN_KEY, result.token);
}

export async function staffSignIn(data: FormData) {
  const { data: result, error } = await createClient().rpc("staff_sign_in", {
    p_phone: normalizePhone(String(data.get("phone") ?? "")) ?? "",
    p_password: String(data.get("password") ?? ""),
  });
  if (error) throw new Error(error.message);
  keepSession(result);
  return checkinUrl(data);
}

/** First-time login. Works only for a phone number and name the office has already registered. */
export async function staffSetup(data: FormData) {
  const password = String(data.get("password") ?? "");
  if (password !== data.get("confirm")) throw new Error("The two passwords are different.");

  const { data: result, error } = await createClient().rpc("staff_set_password", {
    p_phone: normalizePhone(String(data.get("phone") ?? "")) ?? "",
    p_name: String(data.get("name") ?? ""),
    p_password: password,
  });
  if (error) throw new Error(error.message);
  keepSession(result);
  return checkinUrl(data);
}

export async function staffSignOut() {
  const token = getToken();
  window.localStorage.removeItem(TOKEN_KEY);
  if (token) await createClient().rpc("staff_sign_out", { p_token: token });
  return "/checkin";
}

/** The signed-in person's day so far, or null when nobody is signed in. */
export async function getStaffToday() {
  const token = getToken();
  if (!token) return null;
  const { data, error } = await createClient().rpc("staff_today", { p_token: token });
  if (error) throw new Error(error.message);
  return data;
}

export async function punch(kind: "in" | "out", gps: GpsReading | null, qrToken: string | null) {
  const { data, error } = await createClient().rpc("staff_punch", {
    p_token: getToken() ?? "",
    p_kind: kind,
    p_latitude: gps?.latitude ?? null,
    p_longitude: gps?.longitude ?? null,
    p_accuracy: gps?.accuracy ?? null,
    p_qr: qrToken,
  });
  if (error) throw new Error(error.message);
  return data;
}

/** The signed-in person's own month, or null when nobody is signed in. */
export async function getStaffMonth(month: string) {
  const token = getToken();
  if (!token) return null;
  const { data, error } = await createClient().rpc("staff_month", { p_token: token, p_month: `${month}-01` });
  if (error) throw new Error(error.message);
  if (!data) return null;
  const { employee, settings, holidays, punches } = data;
  return { employee, settings, summary: summarizeMonth(month, employee, punches, holidays, settings, todayInIndia()) };
}
