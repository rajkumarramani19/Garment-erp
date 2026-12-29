"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Employee } from "@/lib/database.types";

export async function saveEmployee(formData: FormData) {
  const supabase = await createClient();
  const text = (key: string) => String(formData.get(key) ?? "").trim();
  const id = text("id");

  const values = {
    code: text("code"),
    name: text("name"),
    department: text("department"),
    designation: text("designation"),
    gender: text("gender") as Employee["gender"],
    monthly_salary: Number(text("monthly_salary")),
    joined_on: text("joined_on") || null,
    left_on: text("left_on") || null,
  };

  const { error } = id
    ? await supabase.from("employees").update(values).eq("id", id)
    : await supabase.from("employees").insert(values);

  if (error) {
    const message = error.code === "23505" ? `Employee code ${values.code} is already used.` : error.message;
    redirect(`/employees?${new URLSearchParams({ ...(id && { edit: id }), error: message })}`);
  }

  revalidatePath("/employees");
  revalidatePath("/attendance");
  revalidatePath("/reports/attendance");
  revalidatePath("/reports/late");
  redirect("/employees");
}
