import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Bot, CalendarCheck2, ShieldCheck, Sparkles } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { isDemoMode, publicBookingPath, salesEmail, siteName } from "@/lib/site";

export const metadata: Metadata = {
  title: "Owner sign in",
  robots: { index: false, follow: false },
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: { callbackUrl?: string; passwordChanged?: string };
}) {
  const callbackUrl =
    searchParams.callbackUrl && searchParams.callbackUrl.startsWith("/")
      ? searchParams.callbackUrl
      : "/dashboard";
  const demoMode = isDemoMode();
  const name = siteName();
  const supportEmail = salesEmail();
  const home = publicBookingPath();

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-ink p-10 text-cream lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 grain" />
        <div className="absolute -right-24 top-24 h-80 w-80 rounded-full bg-clay/20 blur-3xl" />
        <div className="absolute bottom-10 left-10 h-64 w-64 rounded-full bg-teal/30 blur-3xl" />

        <div className="relative">
          <Link href={demoMode ? "/" : home} className="inline-flex items-center gap-2.5 text-cream/80 transition-colors hover:text-cream">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-cream/10"><CalendarCheck2 className="h-4 w-4" /></span>
            <span className="font-display text-xl text-cream">{demoMode ? "SlotWise" : name}</span>
          </Link>
        </div>

        <div className="relative max-w-md">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/50">
            <Sparkles className="h-3.5 w-3.5 text-clay" /> The owner's view
          </p>
          <h2 className="display mt-4 text-4xl leading-[1.05]">
            Know what tomorrow looks like before it arrives.
          </h2>
          <div className="mt-8 space-y-3">
            {[
              { icon: CalendarCheck2, text: "Today's schedule by staff, with risk badges." },
              { icon: Bot, text: "Every AI and WhatsApp conversation, in one log." },
              { icon: ShieldCheck, text: "Deposits and reminders that follow your policy." },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3 text-sm text-cream/75">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-cream/15 bg-cream/[0.04]">
                  <item.icon className="h-3.5 w-3.5" />
                </span>
                {item.text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[11px] text-cream/40">
          {demoMode
            ? "Demo data only. Payments, WhatsApp, and AI run in mock mode unless configured."
            : `Owner access for ${name}.`}
        </p>
      </section>

      <section className="relative flex min-h-screen flex-col bg-cream px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href={demoMode ? "/" : home} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> {demoMode ? "Back to SlotWise" : "Back to booking page"}
          </Link>
          <span className="rounded-full border bg-card px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Owner portal
          </span>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <LoginForm
            callbackUrl={callbackUrl}
            demoMode={demoMode}
            supportEmail={supportEmail}
            passwordChanged={searchParams.passwordChanged === "1"}
          />
        </div>
        {demoMode && (
          <p className="text-center text-[10px] text-muted-foreground lg:hidden">
            Salon: owner@demo-salon.test · Clinic: owner@demo-clinic.test · demo1234
          </p>
        )}
      </section>
    </main>
  );
}
