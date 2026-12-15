import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock3, MessageCircle } from "lucide-react";
import { LeadForm } from "@/components/public/lead-form";
import { BUSINESS_TYPES, PLANS, planByKey } from "@/lib/pricing";
import { isClientMode, salesEmail, salesWhatsapp, whatsappLink } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Start setup",
  description:
    "Request a done-for-you SlotWise setup for your business. We scope, configure, test, and hand over your booking site.",
};

export default function StartPage({
  searchParams,
}: {
  searchParams: { plan?: string };
}) {
  if (isClientMode()) notFound();

  const requested = planByKey(searchParams.plan);
  const whatsapp = salesWhatsapp();
  const email = salesEmail();
  const chatLink = whatsappLink(
    whatsapp,
    "Hi, I have a question about setting up SlotWise for my business.",
  );

  return (
    <main className="min-h-screen bg-cream">
      <header className="border-b bg-card/50">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-ink text-cream">
              <Clock3 className="h-4 w-4" />
            </span>
            <span className="font-display text-xl">SlotWise</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to home
          </Link>
        </div>
      </header>

      <div className="container grid gap-10 py-10 lg:grid-cols-[0.85fr_1.15fr] lg:py-14">
        <div>
          <p className="eyebrow">Done-for-you setup</p>
          <h1 className="display mt-3 text-4xl leading-[1.05] sm:text-5xl">
            Tell us about your business.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-foreground/70">
            We set up the booking page, services, staff hours, reminders, and dashboard for you.
            No self-serve setup, no keys to paste.
          </p>

          <ol className="mt-8 space-y-4">
            {[
              {
                title: "We reply within one business day",
                body: "On WhatsApp or email, to schedule a 15-minute scoping call.",
              },
              {
                title: "You get a fixed quote",
                body: "Plan, setup fee, and any add-ons confirmed in writing before any work starts.",
              },
              {
                title: "We configure and test with you",
                body: "Then hand over owner access after a successful test booking and payment.",
              },
            ].map((item, index) => (
              <li key={item.title} className="flex gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-cream">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{item.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-8 rounded-2xl border bg-card p-5">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <MessageCircle className="h-4 w-4 text-teal" /> Prefer to chat first?
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Ask a question on WhatsApp or email — no pressure, no signup.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium">
              <a href={chatLink} target="_blank" rel="noreferrer" className="text-foreground underline underline-offset-2">
                WhatsApp us
              </a>
              <a href={`mailto:${email}`} className="text-foreground underline underline-offset-2">
                {email}
              </a>
            </div>
          </div>

          <ul className="mt-7 space-y-2 text-xs text-muted-foreground">
            {[
              "Dedicated deployment on your own domain",
              "Payments go straight to your Razorpay account",
              "Setup fee includes branding, configuration, and handover",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal" /> {item}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <LeadForm
            plans={PLANS.map((plan) => ({
              value: plan.key,
              label: plan.name,
              price: plan.monthly,
              setup: plan.setup,
            }))}
            businessTypes={BUSINESS_TYPES.map((type) => ({ value: type.value, label: type.label }))}
            defaultPlan={requested?.key}
            whatsappLink={chatLink}
            email={email}
          />
          <p className="mt-4 text-center text-[10px] leading-relaxed text-muted-foreground">
            By sending a request you agree to our{" "}
            <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
              privacy policy
            </Link>
            . Prices exclude GST; WhatsApp/Meta and Razorpay fees are passed through at cost.
          </p>
        </div>
      </div>
    </main>
  );
}
