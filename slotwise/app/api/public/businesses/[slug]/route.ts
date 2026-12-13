import type { NextRequest } from "next/server";
import { clientIp, jsonError } from "@/lib/auth-guard";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getBusinessWithCatalog } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const limit = rateLimit(`business:${clientIp(request)}`, 120, 60_000);
    if (!limit.success) return rateLimitResponse(limit);

    const business = await getBusinessWithCatalog(params.slug);
    if (!business) {
      return Response.json({ error: "Business not found." }, { status: 404 });
    }

    return Response.json({
      business: {
        slug: business.slug,
        name: business.name,
        tagline: business.tagline,
        description: business.description,
        brandColor: business.brandColor,
        logoUrl: business.logoUrl,
        phone: business.phone,
        email: business.email,
        address: business.address,
        city: business.city,
        timezone: business.timezone,
        depositPercent: business.depositPercent,
        cancellationWindowHours: business.cancellationWindowHours,
        refundPolicy: business.refundPolicy,
        faqs: business.faqs,
      },
      services: business.services.map((service) => ({
        id: service.id,
        name: service.name,
        description: service.description,
        durationMin: service.durationMin,
        priceInr: service.priceInr,
        depositPercent: service.depositPercent ?? business.depositPercent,
      })),
      staff: business.staff.map((member) => ({
        id: member.id,
        name: member.name,
        title: member.title,
        bio: member.bio,
        color: member.color,
        serviceIds: member.services.map((assignment) => assignment.serviceId),
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
