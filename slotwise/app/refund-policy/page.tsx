import type { Metadata } from "next";
import { LegalShell } from "@/components/public/legal-shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Refund policy",
  description: "How refunds work for SlotWise setup fees and monthly plans.",
};

const UPDATED = "15 December 2026";

export default function RefundPolicyPage() {
  return (
    <LegalShell title="Refund policy" updated={UPDATED}>
      <section>
        <h2 className="display text-xl text-foreground">Setup fees</h2>
        <p className="mt-2">
          The setup fee covers configuration work — branding, your services, staff hours, policies,
          WhatsApp templates, integration setup, a test booking, and handover. Once configuration
          has started, the setup fee is non-refundable.
        </p>
        <p className="mt-2">
          If you cancel before we begin configuration, the setup fee is refunded in full. If we
          cannot complete the setup for reasons within our control and you decide not to proceed,
          we will refund the portion of the setup fee for work not yet performed.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">Monthly fees</h2>
        <p className="mt-2">
          Monthly fees are billed in advance for the upcoming month and are not refundable for a
          period already used. When you cancel with 30 days&apos; written notice, no further monthly
          invoices are raised after the notice period ends. If you have prepaid beyond the notice
          period, we will refund the unused prepaid months.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">Third-party charges</h2>
        <p className="mt-2">
          Charges paid to third parties on your behalf or from your own accounts — for example Meta
          WhatsApp conversation fees, Razorpay payment fees, or domain registration — are not
          refundable by us. Where we have not yet incurred them, we will not pass them on.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">Service problems</h2>
        <p className="mt-2">
          If the service is unavailable or materially broken for an extended period because of
          something we are responsible for, contact us. We will first try to fix it; if we cannot,
          we will offer a proportionate credit or refund for the affected period.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">How to request a refund</h2>
        <p className="mt-2">
          Email{" "}
          <a href="mailto:hello@polarbeam.dev" className="font-medium text-foreground underline underline-offset-2">
            hello@polarbeam.dev
          </a>{" "}
          or WhatsApp{" "}
          <a
            href="https://wa.me/918127679906"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-foreground underline underline-offset-2"
          >
            +91 81276 79906
          </a>{" "}
          with your business name, invoice number, and the reason. Approved refunds are returned to
          the original payment method within 7–10 business days. Bank or gateway processing times
          may add to that.
        </p>
      </section>
    </LegalShell>
  );
}
