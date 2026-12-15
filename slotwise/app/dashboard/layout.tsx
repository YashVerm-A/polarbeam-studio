import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/shell";
import { requireOwner } from "@/lib/auth-guard";
import { getTenantById } from "@/lib/repositories";
import { isClientMode, siteName } from "@/lib/site";
import { paymentsMode } from "@/lib/payments/razorpay";
import { whatsappMode } from "@/lib/whatsapp/client";
import { aiProvider } from "@/lib/ai/providers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requireOwner();
  if (!session?.user?.tenantId) redirect("/login?callbackUrl=/dashboard");

  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) redirect("/login");

  return (
    <DashboardShell
      tenant={{
        name: tenant.name,
        slug: tenant.slug,
        brandColor: tenant.brandColor,
        timezone: tenant.timezone,
      }}
      user={{ name: session.user.name ?? "Owner", email: session.user.email ?? "" }}
      clientMode={isClientMode()}
      siteName={siteName()}
      modes={{
        paymentsLive: paymentsMode() === "live",
        whatsappLive: whatsappMode() === "live",
        aiLive: aiProvider() !== "mock",
      }}
    >
      {children}
    </DashboardShell>
  );
}
