import { api } from "@/lib/api";
import { newPassword, passwordKey } from "@/lib/password";

const MIN_PASSWORD = 8;

const readEmail = (data: FormData) => String(data.get("email") ?? "").trim().toLowerCase();

export async function signIn(data: FormData) {
  const email = readEmail(data);
  await api("officeSignIn", { email, key: await passwordKey("office", email, String(data.get("password") ?? "")) });

  const to = String(data.get("redirectTo") ?? "");
  return /^\/(?![/\\])/.test(to) ? to : "/attendance"; // only pages of this app
}

async function newLogin(data: FormData) {
  const email = readEmail(data);
  return { email, key: await passwordKey("office", email, newPassword(data, MIN_PASSWORD)) };
}

/** First office login, or a new password for a forgotten one, using a one-time code. */
export async function setUpOffice(data: FormData) {
  await api("officeSetup", { ...(await newLogin(data)), code: data.get("code") });
  return "/attendance";
}

export async function saveOfficeLogin(data: FormData) {
  await api("saveOfficeLogin", await newLogin(data));
}
