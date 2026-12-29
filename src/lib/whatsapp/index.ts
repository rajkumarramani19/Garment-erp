import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Self-contained WhatsApp Business Cloud API integration.
 * Configure via WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_ALERT_TO_NUMBER.
 * If those env vars are not set, sends are skipped (logged, not thrown) so the
 * rest of the app works before WhatsApp is configured.
 */

interface SendAlertOptions {
  relatedType?: string;
  relatedId?: string;
  /**
   * Send an approved Meta template instead of free text. Needed for messages
   * sent when the recipient hasn't written to the business number in 24 hours.
   */
  template?: { name: string; language: string; bodyParams: string[] };
}

export async function sendWhatsAppAlert(message: string, options: SendAlertOptions = {}) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const toNumber = process.env.WHATSAPP_ALERT_TO_NUMBER;

  const admin = createAdminClient();

  if (!token || !phoneNumberId || !toNumber) {
    await admin.from("whatsapp_log").insert({
      message,
      status: "skipped",
      related_type: options.relatedType ?? null,
      related_id: options.relatedId ?? null,
      error: "WhatsApp API not configured (missing env vars)",
    });
    return { skipped: true };
  }

  try {
    const res = await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toNumber,
        ...(options.template
          ? {
              type: "template",
              template: {
                name: options.template.name,
                language: { code: options.template.language },
                components: [
                  {
                    type: "body",
                    parameters: options.template.bodyParams.map((text) => ({ type: "text", text })),
                  },
                ],
              },
            }
          : { type: "text", text: { body: message } }),
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      await admin.from("whatsapp_log").insert({
        message,
        status: "failed",
        related_type: options.relatedType ?? null,
        related_id: options.relatedId ?? null,
        error: errText.slice(0, 1000),
      });
      return { skipped: false, ok: false };
    }

    await admin.from("whatsapp_log").insert({
      message,
      status: "sent",
      related_type: options.relatedType ?? null,
      related_id: options.relatedId ?? null,
    });
    return { skipped: false, ok: true };
  } catch (err) {
    await admin.from("whatsapp_log").insert({
      message,
      status: "failed",
      related_type: options.relatedType ?? null,
      related_id: options.relatedId ?? null,
      error: err instanceof Error ? err.message : "Unknown error",
    });
    return { skipped: false, ok: false };
  }
}

export async function alertApprovalNeeded(params: {
  stageEntryId: string;
  orderStyleNumber: string;
  stage: string;
  contractorName: string;
  qtyDone: number;
}) {
  const message =
    `Approval needed: ${params.stage} entry for order ${params.orderStyleNumber} ` +
    `(contractor: ${params.contractorName}, qty done: ${params.qtyDone}) is pending your approval.`;
  return sendWhatsAppAlert(message, { relatedType: "stage_entry", relatedId: params.stageEntryId });
}

export async function alertTnaLate(params: {
  milestoneId: string;
  orderStyleNumber: string;
  milestone: string;
  plannedDate: string;
}) {
  const message =
    `TNA alert: "${params.milestone}" for order ${params.orderStyleNumber} is late. ` +
    `Planned date was ${params.plannedDate}.`;
  return sendWhatsAppAlert(message, { relatedType: "tna_milestone", relatedId: params.milestoneId });
}
