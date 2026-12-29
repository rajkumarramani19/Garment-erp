"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { CheckinMode } from "@/lib/database.types";

const PAGE = "/attendance/check-in";

export async function saveCheckinMode(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("attendance_settings")
    .update({ checkin_mode: String(formData.get("checkin_mode")) as CheckinMode })
    .eq("id", 1);
  if (error) throw new Error(error.message);
  revalidatePath(PAGE);
}

export async function addLocation(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("work_locations").insert({
    name: String(formData.get("name")).trim(),
    latitude: Number(formData.get("latitude")),
    longitude: Number(formData.get("longitude")),
    radius_m: Number(formData.get("radius_m")),
  });
  if (error) throw new Error(error.message);
  revalidatePath(PAGE);
}

export async function deleteLocation(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("work_locations").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(PAGE);
}
