import Link from "next/link";
import { Search, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireOwner } from "@/lib/auth-guard";
import { getTenantById, listCustomers } from "@/lib/repositories";
import { dateLabel } from "@/lib/time";
import { initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Customers" };

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const session = await requireOwner();
  if (!session?.user?.tenantId) return null;
  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) return null;

  const query = searchParams.q || "";
  const customers = await listCustomers(tenant.id, query || undefined);
  const withEmail = customers.filter((customer) => customer.email).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="display text-3xl">Customers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {customers.length} {customers.length === 1 ? "customer" : "customers"}
          {query ? ` matching “${query}”` : ""} · {withEmail} with email · opt-outs are honoured everywhere.
        </p>
      </div>

      <Card className="p-3">
        <form method="GET" className="flex items-end gap-2" role="search">
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Search customers</span>
            <span className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                name="q"
                defaultValue={query}
                placeholder="Name or phone number"
                className="h-9 w-full max-w-sm rounded-xl border bg-background pl-8 pr-3 text-xs outline-none focus:ring-2 focus:ring-ring"
              />
            </span>
          </label>
          <Button type="submit" size="sm" className="h-9">Search</Button>
          {query && (
            <Button asChild size="sm" variant="ghost" className="h-9">
              <Link href="/dashboard/customers">Clear</Link>
            </Button>
          )}
        </form>
      </Card>

      <Card className="overflow-hidden">
        {customers.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-secondary text-muted-foreground">
              <Users className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-semibold">No customers yet</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
              Customers are created automatically on the first booking. Try the public booking page or the WhatsApp simulator.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b bg-secondary/30 text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Customer</th>
                  <th className="px-3 py-2.5 font-semibold">Contact</th>
                  <th className="px-3 py-2.5 font-semibold">Bookings</th>
                  <th className="px-3 py-2.5 font-semibold">Last visit</th>
                  <th className="px-3 py-2.5 font-semibold">WhatsApp</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {customers.map((customer) => {
                  const last = customer.bookings[0]?.startAt;
                  return (
                    <tr key={customer.id} className="transition-colors hover:bg-secondary/20">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-[10px] font-bold">
                            {initials(customer.name)}
                          </span>
                          <div>
                            <p className="text-xs font-semibold">{customer.name}</p>
                            <p className="text-[10px] text-muted-foreground">
                              Since {dateLabel(customer.createdAt, tenant.timezone, "MMM yyyy")}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-xs">{customer.phone}</p>
                        <p className="text-[10px] text-muted-foreground">{customer.email ?? "No email"}</p>
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold tabular">{customer._count.bookings}</td>
                      <td className="px-3 py-3 text-xs text-muted-foreground">
                        {last ? dateLabel(last, tenant.timezone, "d MMM yyyy") : "None"}
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={customer.optOut ? "danger" : "success"} className="text-[9px]">
                          {customer.optOut ? "Opted out" : "Subscribed"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/dashboard/customers/${customer.id}`}>Open</Link>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
