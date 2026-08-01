"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ProductionStage } from "@/lib/constants";
import { alertApprovalNeeded } from "@/lib/whatsapp";

function num(formData: FormData, key: string): number {
  const v = formData.get(key);
  return v ? Number(v) : 0;
}

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  return v ? String(v) : null;
}

export async function createStageEntry(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const orderId = String(formData.get("order_id"));
  const stage = String(formData.get("stage")) as ProductionStage;
  const contractorName = String(formData.get("contractor_name"));
  const qtyDone = num(formData, "qty_done");

  const { data, error } = await supabase
    .from("stage_entries")
    .insert({
      order_id: orderId,
      stage,
      contractor_name: contractorName,
      entry_date: str(formData, "entry_date") ?? new Date().toISOString().slice(0, 10),
      qty_done: qtyDone,
      qty_rejected: num(formData, "qty_rejected"),
      qty_rework: num(formData, "qty_rework"),
      notes: str(formData, "notes"),
      created_by: user?.id,
    })
    .select("id, order:orders(style_number)")
    .single();

  if (error) throw new Error(error.message);

  revalidatePath("/production");
  revalidatePath("/approvals");

  const styleNumber = (data.order as unknown as { style_number: string } | null)?.style_number ?? orderId;
  await alertApprovalNeeded({
    stageEntryId: data.id,
    orderStyleNumber: styleNumber,
    stage,
    contractorName,
    qtyDone,
  });

  redirect("/production");
}

export async function approveStageEntry(entryId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase
    .from("stage_entries")
    .update({
      approval_status: "approved",
      approved_at: new Date().toISOString(),
      approved_by: user?.id,
    })
    .eq("id", entryId);

  if (error) throw new Error(error.message);

  revalidatePath("/production");
  revalidatePath("/approvals");
  revalidatePath("/contractors/payments");
  revalidatePath("/contractors");
}
