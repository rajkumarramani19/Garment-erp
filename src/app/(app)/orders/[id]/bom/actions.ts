"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

function num(formData: FormData, key: string): number {
  const v = formData.get(key);
  return v ? Number(v) : 0;
}

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  return v ? String(v) : null;
}

export async function addFabricRow(orderId: string, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("fabric_plan").insert({
    order_id: orderId,
    fabric_type: String(formData.get("fabric_type")),
    gsm: num(formData, "gsm"),
    consumption_per_piece: num(formData, "consumption_per_piece"),
    wastage_percent: num(formData, "wastage_percent"),
    supplier: str(formData, "supplier"),
    lead_time_days: num(formData, "lead_time_days"),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/orders/${orderId}/bom`);
}

export async function deleteFabricRow(orderId: string, rowId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("fabric_plan").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidatePath(`/orders/${orderId}/bom`);
}

export async function addTrimRow(orderId: string, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("trims_bom").insert({
    order_id: orderId,
    trim_name: String(formData.get("trim_name")),
    consumption_per_piece: num(formData, "consumption_per_piece"),
    supplier: str(formData, "supplier"),
    lead_time_days: num(formData, "lead_time_days"),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/orders/${orderId}/bom`);
}

export async function deleteTrimRow(orderId: string, rowId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("trims_bom").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidatePath(`/orders/${orderId}/bom`);
}
