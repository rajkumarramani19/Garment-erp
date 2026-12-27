"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Only allow paths inside this app, so a crafted login link can't send people elsewhere. */
function safePath(value: FormDataEntryValue | null): string {
  const path = typeof value === "string" ? value : "";
  return /^\/(?![/\\])/.test(path) && !/[\t\r\n]/.test(path) ? path : "/";
}

export async function signIn(formData: FormData) {
  const redirectTo = safePath(formData.get("redirectTo"));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (error) redirect(`/login?error=1&redirectTo=${encodeURIComponent(redirectTo)}`);
  redirect(redirectTo);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
