import { createClient } from "@/lib/supabase/client";
import { normalizePhone } from "@/lib/checkin";
import type { Employee } from "@/lib/database.types";

export async function saveEmployee(formData: FormData) {
  const supabase = createClient();
  const text = (key: string) => String(formData.get(key) ?? "").trim();
  const id = text("id");

  const fail = (message: string): never => {
    throw new Error(message);
  };

  const phone = text("phone") ? normalizePhone(text("phone")) : null;
  if (text("phone") && !phone) fail("Enter a 10-digit mobile number.");

  const values = {
    phone,
    company_id: text("company_id"),
    code: text("code"),
    name: text("name"),
    department: text("department"),
    designation: text("designation"),
    gender: text("gender") as Employee["gender"],
    monthly_salary: Number(text("monthly_salary")),
    shift_start: text("shift_start") || null,
    joined_on: text("joined_on") || null,
    left_on: text("left_on") || null,
  };

  const { error } = id
    ? await supabase.from("employees").update(values).eq("id", id)
    : await supabase.from("employees").insert(values);

  if (error) {
    if (error.code !== "23505") fail(error.message);
    fail(error.message.includes("phone") ? "That phone number belongs to another employee." : `Employee code ${values.code} is already used.`);
  }

  return "/employees";
}

/** Removes the login, signing the person out; they can then set a new password from the check-in page. */
export async function resetStaffLogin(employeeId: string) {
  const { error } = await createClient().rpc("reset_staff_login", { p_employee: employeeId });
  if (error) throw new Error(error.message);
}
