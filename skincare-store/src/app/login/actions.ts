"use server";

import { redirect } from "next/navigation";
import { toFullPhone } from "@/lib/store/phone";
import { createClient } from "@/lib/supabase/server";

/** Only allow paths inside this app, so a crafted login link can't send people elsewhere. */
function safePath(value: FormDataEntryValue | null): string {
  const path = typeof value === "string" ? value : "";
  return /^\/(?![/\\])/.test(path) && !/[\t\r\n]/.test(path) ? path : "/";
}

export async function signIn(formData: FormData) {
  const redirectTo = safePath(formData.get("redirectTo"));
  const phone = toFullPhone(String(formData.get("phone") ?? ""));
  const supabase = await createClient();
  const signedIn = !!phone && !(await supabase.auth.signInWithPassword({ phone, password: String(formData.get("password") ?? "") })).error;
  if (!signedIn) redirect(`/login?error=1&redirectTo=${encodeURIComponent(redirectTo)}`);
  redirect(redirectTo);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
