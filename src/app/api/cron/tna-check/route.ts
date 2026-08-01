import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { alertTnaLate } from "@/lib/whatsapp";

/**
 * Daily job (see vercel.json) that flags TNA milestones which have gone
 * late - i.e. still incomplete past their planned date - and sends one
 * WhatsApp alert per milestone (late_alert_sent guards against repeats).
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const today = new Date().toISOString().slice(0, 10);

  const { data: lateMilestones, error } = await supabase
    .from("tna_milestones")
    .select("id, milestone, planned_date, order:orders(style_number)")
    .is("actual_date", null)
    .eq("late_alert_sent", false)
    .lt("planned_date", today);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let sent = 0;
  for (const m of lateMilestones ?? []) {
    const styleNumber = (m.order as unknown as { style_number: string } | null)?.style_number ?? "unknown";
    await alertTnaLate({
      milestoneId: m.id,
      orderStyleNumber: styleNumber,
      milestone: m.milestone,
      plannedDate: m.planned_date!,
    });
    await supabase.from("tna_milestones").update({ late_alert_sent: true }).eq("id", m.id);
    sent += 1;
  }

  return NextResponse.json({ checked: lateMilestones?.length ?? 0, alertsSent: sent });
}
