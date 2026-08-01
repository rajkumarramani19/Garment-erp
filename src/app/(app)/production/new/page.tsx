import { createClient } from "@/lib/supabase/server";
import { StageEntryForm } from "@/components/production/stage-entry-form";
import { createStageEntry } from "../actions";

export default async function NewStageEntryPage() {
  const supabase = await createClient();
  const { data: orders } = await supabase
    .from("orders")
    .select("id, style_number, lot_number")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">New production stage entry</h1>
      <StageEntryForm orders={orders ?? []} action={createStageEntry} />
    </div>
  );
}
