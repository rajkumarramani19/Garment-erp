import { api } from "@/lib/api";
import { summarizeMonth, todayInIndia } from "@/lib/attendance";
import { normalizePhone, type GpsReading } from "@/lib/checkin";
import { newPassword, passwordKey } from "@/lib/password";

const checkinUrl = (data: FormData) => {
  const qr = String(data.get("qr") ?? "");
  return qr ? `/checkin?qr=${encodeURIComponent(qr)}` : "/checkin";
};

function readPhone(data: FormData): string {
  const phone = normalizePhone(String(data.get("phone") ?? ""));
  if (!phone) throw new Error("Enter your 10-digit phone number.");
  return phone;
}

export async function staffSignIn(data: FormData) {
  const phone = readPhone(data);
  await api("staffSignIn", { phone, key: await passwordKey("staff", phone, String(data.get("password") ?? "")) });
  return checkinUrl(data);
}

/** First-time login. Works only for a phone number and name the office has already registered. */
export async function staffSetup(data: FormData) {
  const phone = readPhone(data);
  const key = await passwordKey("staff", phone, newPassword(data, 4));
  await api("staffSetPassword", { phone, name: data.get("name"), key });
  return checkinUrl(data);
}

export async function staffSignOut() {
  await api("staffSignOut");
  return "/checkin";
}

/** The signed-in person's day so far, or null when nobody is signed in. */
export const getStaffToday = () => api("staffToday");

export const punch = (kind: "in" | "out", gps: GpsReading | null, qr: string | null) =>
  api("staffPunch", { kind, gps, qr });

/** The signed-in person's own month, or null when nobody is signed in. */
export async function getStaffMonth(month: string) {
  const own = await api("staffMonth", { month });
  if (!own) return null;
  const { employee, settings, holidays, punches } = own;
  return { employee, settings, summary: summarizeMonth(month, employee, punches, holidays, settings, todayInIndia()) };
}
