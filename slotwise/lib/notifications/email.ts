import type { Lead } from "@prisma/client";
import { markLeadNotified } from "@/lib/leads";
import { planLabel } from "@/lib/pricing";

type NotifyResult = { sent: boolean };

/**
 * Emails a new setup request via Brevo's transactional API. Optional: leads are
 * always stored first, so a missing key or provider outage never loses a lead.
 * Never logs lead PII or the API key.
 */
export async function sendLeadNotification(lead: Lead): Promise<NotifyResult> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const to = process.env.LEAD_NOTIFY_EMAIL?.trim();
  if (!apiKey || !to) return { sent: false };

  const from = process.env.LEAD_FROM_EMAIL?.trim() || "hello@polarbeam.dev";
  const lines = [
    `New setup request — ${lead.businessName}`,
    "",
    `Name: ${lead.name}`,
    `Business: ${lead.businessName}`,
    `Phone: ${lead.phone}`,
    `Email: ${lead.email ?? "not provided"}`,
    `City: ${lead.city ?? "not provided"}`,
    `Business type: ${lead.businessType ?? "not provided"}`,
    `Locations: ${lead.locations}`,
    `Plan: ${planLabel(lead.plan) ?? "not selected"}`,
    "",
    "Message:",
    lead.message ?? "—",
    "",
    `Lead ID: ${lead.id}`,
    `Received: ${lead.createdAt.toISOString()}`,
  ];

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        sender: { name: "SlotWise", email: from },
        to: [{ email: to }],
        ...(lead.email ? { replyTo: { email: lead.email, name: lead.name } } : {}),
        subject: `New SlotWise setup request — ${lead.businessName.replace(/[\r\n]+/g, " ").trim()}`,
        textContent: lines.join("\n"),
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      console.error(`[leads] Brevo notification failed (${response.status}) for lead ${lead.id}`);
      return { sent: false };
    }

    await markLeadNotified(lead.id);
    return { sent: true };
  } catch {
    console.error(`[leads] Brevo notification error for lead ${lead.id}`);
    return { sent: false };
  }
}
