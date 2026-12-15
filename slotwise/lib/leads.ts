import type { Lead } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { LeadInput } from "@/lib/validation/leads";

export async function createLead(input: LeadInput, source = "website"): Promise<Lead> {
  return prisma.lead.create({
    data: {
      name: input.name,
      businessName: input.businessName,
      phone: input.phone,
      email: input.email,
      city: input.city,
      businessType: input.businessType,
      locations: input.locations,
      plan: input.plan,
      message: input.message,
      source,
      consentAt: new Date(),
    },
  });
}

export async function listLeads(limit = 50): Promise<Lead[]> {
  return prisma.lead.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 500),
  });
}

export async function markLeadNotified(leadId: string) {
  return prisma.lead.update({
    where: { id: leadId },
    data: { notifiedAt: new Date() },
  });
}
