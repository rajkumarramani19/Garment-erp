"use server";

import { redirect } from "next/navigation";
import { toFullPhone } from "@/lib/store/phone";
import { askForPassword } from "@/lib/store/team";

/** Tells the admin. The page says the same thing whether or not the number has a login, so it can't be used to look numbers up. */
export async function askAdmin(formData: FormData) {
  const phone = toFullPhone(String(formData.get("phone") ?? ""));
  if (!phone) redirect("/login/forgot?error=phone");
  redirect((await askForPassword(phone)) ? "/login/forgot?sent=1" : "/login/forgot?error=service");
}
