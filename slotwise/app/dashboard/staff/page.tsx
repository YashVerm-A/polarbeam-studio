import { StaffManager } from "@/components/dashboard/staff-manager";
import { requireOwner } from "@/lib/auth-guard";
import { listServices, listStaff, getTenantById } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export const metadata = { title: "Team & hours" };

export default async function StaffPage() {
  const session = await requireOwner();
  if (!session?.user?.tenantId) return null;
  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) return null;

  const [staff, services] = await Promise.all([
    listStaff(tenant.id),
    listServices(tenant.id, true),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="display text-3xl">Team & hours</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {staff.length} team members · slots respect each person's hours, service buffers, holidays, and existing bookings.
        </p>
      </div>

      <StaffManager
        staff={staff.map((member) => ({
          id: member.id,
          name: member.name,
          title: member.title,
          bio: member.bio,
          color: member.color,
          active: member.active,
          sortOrder: member.sortOrder,
          serviceIds: member.services.map((assignment) => assignment.serviceId),
          hours: member.workingHours.map((row) => ({
            dayOfWeek: row.dayOfWeek,
            startMinute: row.startMinute,
            endMinute: row.endMinute,
          })),
        }))}
        services={services.map((service) => ({ id: service.id, name: service.name }))}
      />
    </div>
  );
}
