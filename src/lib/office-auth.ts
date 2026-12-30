import { createClient } from "@/lib/supabase/client";

export async function signIn(formData: FormData) {
  const { error } = await createClient().auth.signInWithPassword({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (error) throw new Error(error.message);

  const to = String(formData.get("redirectTo") ?? "");
  return /^\/(?![/\\])/.test(to) ? to : "/attendance"; // only pages of this app
}

/** The page then notices there is no session and shows the sign-in screen. */
export async function signOut() {
  await createClient().auth.signOut({ scope: "local" });
}
