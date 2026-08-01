"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function updateMilestone(orderId: string, milestoneId: string, formData: FormData) {
  const supabase = await createClient();

  const plannedDate = formData.get("planned_date");
  const actualDate = formData.get("actual_date");

  const { error } = await supabase
    .from("tna_milestones")
    .update({
      planned_date: plannedDate ? String(plannedDate) : null,
      actual_date: actualDate ? String(actualDate) : null,
      // a re-plan or a fresh completion date means the late alert can fire again if it slips again
      late_alert_sent: false,
    })
    .eq("id", milestoneId);

  if (error) throw new Error(error.message);

  revalidatePath(`/orders/${orderId}/tna`);
}
