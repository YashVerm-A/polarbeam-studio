import { ServiceManager } from "@/components/dashboard/service-manager";
import { requireOwner } from "@/lib/auth-guard";
import { getTenantById, listServices } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export const metadata = { title: "Services" };

export default async function ServicesPage() {
  const session = await requireOwner();
  if (!session?.user?.tenantId) return null;
  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) return null;

  const services = await listServices(tenant.id);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="display text-3xl">Services & pricing</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {services.length} services · default deposit {tenant.depositPercent}% · changes apply immediately to new bookings.
        </p>
      </div>
      <ServiceManager
        services={services.map((service) => ({
          id: service.id,
          name: service.name,
          description: service.description,
          durationMin: service.durationMin,
          bufferBeforeMin: service.bufferBeforeMin,
          bufferAfterMin: service.bufferAfterMin,
          priceInr: service.priceInr,
          depositPercent: service.depositPercent,
          active: service.active,
          sortOrder: service.sortOrder,
        }))}
        defaultDepositPercent={tenant.depositPercent}
      />
    </div>
  );
}
