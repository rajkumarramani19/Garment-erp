"use server";

import { redirect } from "next/navigation";
import { isOwner } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";

export async function signIn(formData: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (error) redirect("/login?error=failed");
  if (!isOwner(data.user)) {
    await supabase.auth.signOut({ scope: "local" });
    redirect("/login?error=private");
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
