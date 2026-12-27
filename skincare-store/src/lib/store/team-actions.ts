"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { clearRequest, isAdmin, teamAdmin } from "./team";
import { MIN_PASSWORD } from "./team-types";

/** Both return a message when something went wrong, or null when it worked. */
async function change(id: unknown, changes: { password?: string }): Promise<string | null> {
  const { data } = await (await createClient()).auth.getUser();
  if (!isAdmin(data.user)) return "Only the admin can do this.";
  const team = teamAdmin();
  if (!team) return "Team logins are not set up yet.";
  if (typeof id !== "string" || !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) return "That person was not found.";
  const { error } = await team.updateUserById(id, { ...changes, ...clearRequest });
  if (error) {
    console.error("Team change failed:", error.code ?? error.status);
    return error.code === "weak_password" ? "That password is too easy to guess. Try another." : "That didn't work. Please try again.";
  }
  revalidatePath("/", "layout");
  return null;
}

export async function setMemberPassword(id: string, password: string): Promise<string | null> {
  if (typeof password !== "string" || password.length < MIN_PASSWORD || password.length > 72) return `Use at least ${MIN_PASSWORD} letters or numbers.`;
  return change(id, { password });
}

export async function ignoreRequest(id: string): Promise<string | null> {
  return change(id, {});
}
