import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/shell";
import { requireOwner } from "@/lib/auth-guard";
import { getTenantById } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requireOwner();
  if (!session?.user?.tenantId) redirect("/login?callbackUrl=/dashboard");

  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) redirect("/login");

  return (
    <DashboardShell
      tenant={{ name: tenant.name, slug: tenant.slug, brandColor: tenant.brandColor }}
      user={{ name: session.user.name ?? "Owner", email: session.user.email ?? "" }}
    >
      {children}
    </DashboardShell>
  );
}
