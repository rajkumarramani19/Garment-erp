import { NextResponse, type NextRequest } from "next/server";
import { formatBriefLine, formatBriefText } from "@/lib/brief/build";
import { loadBrief } from "@/lib/brief/load";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendWhatsAppAlert } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/**
 * Morning job (see vercel.json) that WhatsApps the owner the daily brief.
 * Refuses to run without CRON_SECRET, because middleware leaves /api open.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  try {
    const brief = await loadBrief(supabase);

    // Vercel can occasionally run a cron twice; send at most one per factory day.
    const { data: alreadySent, error } = await supabase
      .from("whatsapp_log")
      .select("id")
      .eq("related_type", "daily_brief")
      .eq("status", "sent")
      .gte("sent_at", `${brief.today}T00:00:00+05:30`)
      .limit(1);
    if (error) throw new Error(error.message);
    if (alreadySent.length > 0) {
      return NextResponse.json({ date: brief.today, result: "already sent" });
    }

    const templateName = process.env.WHATSAPP_BRIEF_TEMPLATE;
    const result = await sendWhatsAppAlert(formatBriefText(brief), {
      relatedType: "daily_brief",
      template: templateName
        ? {
            name: templateName,
            language: process.env.WHATSAPP_BRIEF_TEMPLATE_LANGUAGE || "en",
            bodyParams: [formatBriefLine(brief)],
          }
        : undefined,
    });

    if (result.skipped) return NextResponse.json({ date: brief.today, result: "skipped" });
    return NextResponse.json(
      { date: brief.today, result: result.ok ? "sent" : "failed" },
      { status: result.ok ? 200 : 502 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
