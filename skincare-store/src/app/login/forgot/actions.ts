"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { toFullPhone } from "@/lib/store/phone";
import { createClient } from "@/lib/supabase/server";
import { MIN_PASSWORD, RESET_COOKIE, type ResetError } from "./rules";

const back = (error: ResetError): never => redirect(`/login/forgot?error=${error}`);

/** Sends a code by SMS. The page says the same thing whether or not the number has a login, so it can't be used to look numbers up. */
export async function sendCode(formData: FormData) {
  const phone = toFullPhone(String(formData.get("phone") ?? ""));
  if (!phone) return back("phone");
  const { error } = await (await createClient()).auth.signInWithOtp({ phone, options: { shouldCreateUser: false } });
  if (error) console.error("Reset code not sent:", error.code ?? error.status);
  (await cookies()).set(RESET_COOKIE, phone, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 15 * 60, path: "/login" });
  redirect("/login/forgot");
}

export async function changeNumber() {
  (await cookies()).delete({ name: RESET_COOKIE, path: "/login" });
  redirect("/login/forgot");
}

export async function setPassword(formData: FormData) {
  const saved = await cookies();
  const phone = saved.get(RESET_COOKIE)?.value;
  if (!phone) return back("expired");
  const password = String(formData.get("password") ?? "");
  // checked first, because a code only works once
  if (password.length < MIN_PASSWORD) return back("short");
  if (password !== String(formData.get("again") ?? "")) return back("match");

  const { auth } = await createClient();
  const token = String(formData.get("code") ?? "").replace(/\D/g, "");
  const { error: wrongCode } = await auth.verifyOtp({ phone, token, type: "sms" });
  if (wrongCode) return back("code");

  const { error } = await auth.updateUser({ password });
  // choosing the old password again is fine: it works, and now they know it
  if (error && error.code !== "same_password") {
    await auth.signOut({ scope: "local" });
    return back("refused");
  }
  await auth.signOut({ scope: "others" });
  saved.delete({ name: RESET_COOKIE, path: "/login" });
  redirect("/");
}
