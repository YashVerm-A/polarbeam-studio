import { HolidayManager } from "@/components/dashboard/holiday-manager";
import { requireOwner } from "@/lib/auth-guard";
import { getTenantById, listHolidays, listStaff } from "@/lib/repositories";
import { dateLabel, todayKey } from "@/lib/time";

export const dynamic = "force-dynamic";

export const metadata = { title: "Time off" };

export default async function HolidaysPage() {
  const session = await requireOwner();
  if (!session?.user?.tenantId) return null;
  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) return null;

  const [holidays, staff] = await Promise.all([
    listHolidays(tenant.id),
    listStaff(tenant.id),
  ]);
  const staffNames = new Map(staff.map((member) => [member.id, member.name]));
  const today = todayKey(tenant.timezone);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="display text-3xl">Time off & holidays</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {holidays.length} {holidays.length === 1 ? "day" : "days"} blocked · dates use {tenant.timezone}.
        </p>
      </div>

      <HolidayManager
        todayKey={today}
        staff={staff.map((member) => ({ id: member.id, name: member.name }))}
        holidays={holidays.map((holiday) => ({
          id: holiday.id,
          label: dateLabel(holiday.date, "UTC", "EEE, d MMM yyyy"),
          reason: holiday.reason,
          staffId: holiday.staffId,
          staffName: holiday.staffId ? staffNames.get(holiday.staffId) ?? "Former staff" : null,
        }))}
      />
    </div>
  );
}
