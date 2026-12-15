import type { Metadata } from "next";
import { LegalShell } from "@/components/public/legal-shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms that apply to SlotWise setup and monthly plans.",
};

const UPDATED = "15 December 2026";

export default function TermsPage() {
  return (
    <LegalShell title="Terms of service" updated={UPDATED}>
      <section>
        <h2 className="display text-xl text-foreground">1. Who we are</h2>
        <p className="mt-2">
          These terms are offered by Polarbeam Studio, a freelance practice of Yash Verma, India
          (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By requesting a setup, paying an invoice, or using
          a SlotWise deployment, a business (&ldquo;you&rdquo;, &ldquo;client&rdquo;) agrees to
          these terms unless a separately signed written agreement says otherwise.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">2. What the service is</h2>
        <p className="mt-2">
          SlotWise is a done-for-you booking and customer-support product. We configure a dedicated
          deployment for your business — booking page, services, staff, hours, reminders, owner
          dashboard, and any enabled integrations — and provide monthly hosting, maintenance, and
          support. Setup is handled by us; there is no self-serve signup.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">3. Pricing and payment</h2>
        <p className="mt-2">
          Current plans are:
        </p>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li><strong>Starter</strong> — ₹2,499 per month plus ₹14,999 setup.</li>
          <li><strong>Growth</strong> — ₹4,999 per month plus ₹24,999 setup.</li>
          <li><strong>Multi-site</strong> — ₹9,999 per month plus ₹49,999 setup, for up to five locations.</li>
        </ul>
        <p className="mt-2">
          Prices exclude GST and any applicable taxes, which are charged extra. Third-party charges
          — including WhatsApp/Meta conversation fees and Razorpay payment fees — are passed through
          at cost. The scope, final plan, and any add-ons are confirmed in writing before setup
          begins. Setup fees are invoiced before work starts; monthly fees are invoiced in advance
          from the go-live date. Late payments may lead to suspension of the deployment after notice.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">4. Your responsibilities</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>Give us accurate, lawful business information, prices, policies, and hours.</li>
          <li>Keep your owner login credentials secure and let us know about suspected misuse.</li>
          <li>Have the right to use your domain, WhatsApp number, Razorpay account, and any content you provide.</li>
          <li>Use the service lawfully and only for your own business, not to send spam or unlawful messages.</li>
          <li>Comply with applicable consumer, tax, and data-protection laws for your own business and customer data.</li>
        </ul>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">5. Third-party services</h2>
        <p className="mt-2">
          Payments are processed by your own Razorpay account, WhatsApp messages by your own Meta
          WhatsApp Business account, and other integrations by the providers you choose. Those
          providers are governed by their own terms and fees. We are not responsible for outages,
          policy changes, or charges imposed by them, though we will help you configure and
          troubleshoot integrations we support.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">6. Data and ownership</h2>
        <p className="mt-2">
          Your business data — services, staff, bookings, customer records, and messages — belongs
          to your business. We process it to operate the service for you. On request, we will export
          your data in a common format, such as CSV/JSON and a database dump. After cancellation, we
          will hand over the export and delete our active copy after the agreed wind-down window, as
          described in our privacy policy.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">7. Support and availability</h2>
        <p className="mt-2">
          We aim to keep each deployment available and secure, but we do not promise uninterrupted
          service. Supported plans include setup, maintenance, security updates, and reasonable
          support by WhatsApp or email during normal business hours. We may schedule maintenance
          and will give notice where practical.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">8. Cancellation and refunds</h2>
        <p className="mt-2">
          Monthly plans can be cancelled with 30 days&apos; written notice by email or WhatsApp.
          The setup fee is non-refundable once configuration has started. Monthly fees for a period
          already used are not refunded. Our refund policy sets out the details.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">9. Liability</h2>
        <p className="mt-2">
          To the extent permitted by law, our total aggregate liability for any claim arising out of
          the service is limited to the fees paid by you for the three months before the event giving
          rise to the claim. We are not liable for indirect or consequential losses, lost profits,
          or losses caused by third-party providers. Nothing in these terms limits liability that
          cannot be limited by law.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">10. Suspension and termination</h2>
        <p className="mt-2">
          We may suspend or terminate a deployment if invoices remain overdue after notice, if the
          service is used unlawfully or abusively, or if required by law or a third-party provider.
          Where practical, we will give you notice and a chance to fix the issue first.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">11. Governing law</h2>
        <p className="mt-2">
          These terms are governed by the laws of India. The courts at the place where we operate
          have exclusive jurisdiction, unless the law requires otherwise. These terms may be
          updated for future billing periods; the version in force when you pay an invoice applies
          to that period.
        </p>
      </section>
    </LegalShell>
  );
}
