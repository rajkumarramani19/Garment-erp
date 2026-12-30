import { api, formFields } from "@/lib/api";

export async function saveEmployee(data: FormData) {
  await api("saveEmployee", { ...formFields(data), monthly_salary: Number(data.get("monthly_salary")) });
  return "/employees";
}
