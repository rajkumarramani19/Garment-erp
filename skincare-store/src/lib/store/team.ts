import "server-only";
import { createClient, type User } from "@supabase/supabase-js";
import { showPhone } from "./phone";
import type { TeamMember } from "./team-types";

/** Roles and password requests sit in app_metadata, which only the server can change. */
const ASKED = "password_asked_at";

export const isAdmin = (user: User | null) => user?.app_metadata?.role === "admin";

/** Full access to the login service, so only for use after checking who is asking. Null until the server key is set. */
export function teamAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin;
}

async function listUsers(): Promise<User[] | null> {
  const { data, error } = (await teamAdmin()?.listUsers({ perPage: 200 })) ?? { data: null, error: null };
  if (error) console.error("Could not read the team:", error.code ?? error.status);
  return error || !data ? null : data.users;
}

/** Everyone with a login, people waiting for a password first. */
export async function getTeam(): Promise<TeamMember[]> {
  const members = ((await listUsers()) ?? []).map((u): TeamMember => ({
    id: u.id,
    name: typeof u.user_metadata?.name === "string" ? u.user_metadata.name : "",
    phone: showPhone(u.phone ?? ""),
    admin: isAdmin(u),
    askedAt: Number(u.app_metadata?.[ASKED]) || null,
  }));
  return members.sort((a, b) => Number(!!b.askedAt) - Number(!!a.askedAt) || Number(b.admin) - Number(a.admin) || a.phone.localeCompare(b.phone));
}

/** Notes that the person with this number needs a new password. False only when the login service can't be reached. */
export async function askForPassword(fullPhone: string): Promise<boolean> {
  const users = await listUsers();
  if (!users) return false;
  const user = users.find((u) => u.phone && u.phone.replace(/\D/g, "") === fullPhone.replace(/\D/g, ""));
  if (user && !user.app_metadata?.[ASKED]) {
    const { error } = await teamAdmin()!.updateUserById(user.id, { app_metadata: { [ASKED]: Date.now() } });
    if (error) console.error("Password request not saved:", error.code ?? error.status);
  }
  return true;
}

export const clearRequest = { app_metadata: { [ASKED]: null } };
