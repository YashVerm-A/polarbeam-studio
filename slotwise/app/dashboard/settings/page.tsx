import { SecurityForm } from "@/components/dashboard/security-form";
import { SettingsForm } from "@/components/dashboard/settings-form";
import { requireOwner } from "@/lib/auth-guard";
import { getTenantById } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await requireOwner();
  if (!session?.user?.tenantId) return null;
  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) return null;

  const faqs = Array.isArray(tenant.faqs)
    ? (tenant.faqs as { question?: string; answer?: string }[])
        .filter((faq) => typeof faq?.question === "string" && typeof faq?.answer === "string")
        .map((faq) => ({ question: faq.question!, answer: faq.answer! }))
    : [];

  return (
    <div className="space-y-5">
      <SettingsForm
        tenant={{
          slug: tenant.slug,
          name: tenant.name,
          tagline: tenant.tagline,
          description: tenant.description,
          brandColor: tenant.brandColor,
          phone: tenant.phone,
          email: tenant.email,
          address: tenant.address,
          city: tenant.city,
          slotIntervalMin: tenant.slotIntervalMin,
          depositPercent: tenant.depositPercent,
          cancellationWindowHours: tenant.cancellationWindowHours,
          refundPolicy: tenant.refundPolicy,
          whatsappDisplayPhone: tenant.whatsappDisplayPhone,
          timezone: tenant.timezone,
          faqs,
        }}
      />
      <SecurityForm />
    </div>
  );
}
