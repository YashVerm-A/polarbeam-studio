"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  Bot,
  CalendarDays,
  CalendarOff,
  Clock3,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Scissors,
  Settings,
  Sparkles,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const navigation = [
  { href: "/dashboard", label: "Today", icon: LayoutDashboard },
  { href: "/dashboard/bookings", label: "Bookings", icon: CalendarDays },
  { href: "/dashboard/customers", label: "Customers", icon: Users },
  { href: "/dashboard/services", label: "Services", icon: Scissors },
  { href: "/dashboard/staff", label: "Team & hours", icon: UserRound },
  { href: "/dashboard/holidays", label: "Time off", icon: CalendarOff },
  { href: "/dashboard/messages", label: "Messages", icon: MessageSquareText },
  { href: "/dashboard/whatsapp", label: "WhatsApp simulator", icon: Bot },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function DashboardShell({
  children,
  tenant,
  user,
  clientMode,
  siteName,
  modes,
}: {
  children: React.ReactNode;
  tenant: { name: string; slug: string; brandColor: string; timezone: string };
  user: { name: string; email: string };
  clientMode: boolean;
  siteName: string;
  modes: { paymentsLive: boolean; whatsappLive: boolean; aiLive: boolean };
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5" aria-label="Dashboard">
      {navigation.map((item) => {
        const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors",
              active
                ? "bg-cream/10 text-cream"
                : "text-cream/55 hover:bg-cream/[0.06] hover:text-cream/90",
            )}
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const sidebar = (
    <div className="flex h-full flex-col gap-5 p-4">
      <Link href="/dashboard" className="flex items-center gap-2.5 px-1 py-1">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-cream text-ink">
          <Clock3 className="h-4 w-4" />
        </span>
        <span>
          <span className="block font-display text-lg leading-tight text-cream">
            {clientMode ? siteName : "SlotWise"}
          </span>
          <span className="block text-[9px] uppercase tracking-[0.16em] text-cream/40">Owner console</span>
        </span>
      </Link>

      <div className="rounded-xl border border-cream/10 bg-cream/[0.04] p-3">
        <div className="flex items-center gap-2">
          <span
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[10px] font-bold text-white"
            style={{ backgroundColor: tenant.brandColor }}
          >
            {initials(tenant.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-cream">{tenant.name}</p>
            <p className="truncate text-[9px] text-cream/40">/{tenant.slug}</p>
          </div>
        </div>
        <Link
          href={`/b/${tenant.slug}`}
          target="_blank"
          className="mt-2.5 flex items-center justify-between rounded-lg bg-cream/[0.06] px-2 py-1.5 text-[10px] font-medium text-cream/70 transition-colors hover:text-cream"
        >
          View booking page <ExternalLink className="h-3 w-3" />
        </Link>
      </div>

      {nav}

      <div className="rounded-xl border border-cream/10 bg-cream/[0.04] p-3">
        <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-cream/40">
          <Sparkles className="h-2.5 w-2.5" /> {clientMode ? "Integrations" : "Demo mode"}
        </p>
        {clientMode ? (
          <dl className="mt-2 space-y-1 text-[10px] text-cream/50">
            <div className="flex justify-between gap-2">
              <dt>Payments</dt>
              <dd className="font-semibold text-cream/75">{modes.paymentsLive ? "Live" : "Test mode"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>WhatsApp</dt>
              <dd className="font-semibold text-cream/75">{modes.whatsappLive ? "Live" : "Test mode"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>AI assistant</dt>
              <dd className="font-semibold text-cream/75">{modes.aiLive ? "Live" : "Test mode"}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-1.5 text-[10px] leading-relaxed text-cream/50">
            Payments, WhatsApp, and AI are mocked unless env keys are configured.
          </p>
        )}
      </div>

      <div className="border-t border-cream/10 pt-3">
        <div className="flex items-center gap-2 px-1">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-cream/10 text-[10px] font-bold text-cream">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-cream">{user.name}</p>
            <p className="truncate text-[9px] text-cream/40">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOut({ callbackUrl: "/login" })}
            className="rounded-full p-1.5 text-cream/40 transition-colors hover:bg-cream/10 hover:text-cream"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F2EDE3] lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-screen overflow-y-auto bg-ink lg:block">{sidebar}</aside>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-[#F2EDE3]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-xl border bg-card lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="hidden sm:inline">Owner dashboard</span>
              <span className="hidden text-foreground/25 sm:inline">/</span>
              <span className="font-medium text-foreground">
                {navigation.find((item) =>
                  item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href),
                )?.label ?? "Dashboard"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/b/${tenant.slug}`}
              target="_blank"
              className="hidden items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-[11px] font-medium text-foreground/70 transition-colors hover:text-foreground sm:flex"
            >
              <ExternalLink className="h-3 w-3" /> Booking page
            </Link>
            {(!modes.paymentsLive || !modes.whatsappLive || !modes.aiLive) && (
              <span className="rounded-full bg-teal/10 px-2.5 py-1 text-[10px] font-semibold text-teal">Test mode</span>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>

        <footer className="border-t px-4 py-4 text-[10px] text-muted-foreground sm:px-6 lg:px-8">
          {clientMode
            ? `${tenant.name} · ${tenant.timezone}`
            : `SlotWise demo · ${tenant.timezone} · Data is seeded, payments and messages are mocked.`}
        </footer>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          />
          <div className="absolute inset-y-0 left-0 w-[270px] overflow-y-auto bg-ink shadow-2xl">
            <div className="flex justify-end p-2">
              <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)} aria-label="Close menu" className="text-cream hover:bg-cream/10 hover:text-cream">
                <X className="h-4 w-4" />
              </Button>
            </div>
            {sidebar}
          </div>
        </div>
      )}
    </div>
  );
}
