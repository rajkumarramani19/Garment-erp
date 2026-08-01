"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ProductionStage } from "@/lib/constants";

export async function setContractorRate(formData: FormData) {
  const supabase = await createClient();

  const contractorName = String(formData.get("contractor_name"));
  const stage = String(formData.get("stage")) as ProductionStage;
  const ratePerPiece = Number(formData.get("rate_per_piece") ?? 0);

  const { data: existing } = await supabase
    .from("contractor_rates")
    .select("id")
    .eq("contractor_name", contractorName)
    .eq("stage", stage)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("contractor_rates")
      .update({ rate_per_piece: ratePerPiece, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from("contractor_rates")
      .insert({ contractor_name: contractorName, stage, rate_per_piece: ratePerPiece });
    if (error) throw new Error(error.message);
  }

  revalidatePath("/contractors");
  revalidatePath("/contractors/payments");
}
