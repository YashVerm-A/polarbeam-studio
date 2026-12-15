import type { Metadata } from "next";
import { LegalShell } from "@/components/public/legal-shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How SlotWise and Polarbeam Studio collect, use, and protect your data.",
};

const UPDATED = "15 December 2026";

export default function PrivacyPage() {
  return (
    <LegalShell title="Privacy policy" updated={UPDATED}>
      <section>
        <h2 className="display text-xl text-foreground">Who we are</h2>
        <p className="mt-2">
          SlotWise is a booking and customer-support product operated by Polarbeam Studio, a
          freelance practice of Yash Verma, India (&ldquo;we&rdquo;, &ldquo;us&rdquo;). This policy
          explains how we handle personal data when you visit this website, send a setup request,
          or use SlotWise as a business owner.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">Data we collect</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>
            <strong>Setup requests:</strong> the name, business name, phone number, optional email,
            city, business type, number of locations, plan interest, and message you submit through
            our form.
          </li>
          <li>
            <strong>Account data:</strong> the owner name, email, phone, and a hashed password for
            each business account.
          </li>
          <li>
            <strong>Business data:</strong> services, staff, working hours, bookings, customers,
            payments, and message logs stored for each business in its own dedicated deployment.
          </li>
          <li>
            <strong>Technical data:</strong> IP address and request metadata used briefly in memory
            for rate limiting and security; server logs containing request paths and error details.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">How we use it</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>To reply to setup requests and prepare quotes.</li>
          <li>To configure, operate, secure, and support a business&apos;s SlotWise deployment.</li>
          <li>To send booking confirmations, reminders, and service messages on behalf of a business.</li>
          <li>To process deposits and payments through the business&apos;s own payment gateway account.</li>
          <li>To meet legal, tax, and accounting obligations.</li>
        </ul>
        <p className="mt-2">
          We do not sell personal data, and we do not use customer data for advertising.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">Who processes data for us</h2>
        <p className="mt-2">
          We use reputable service providers to host and operate the product. Which providers apply
          to a deployment depends on the services enabled:
        </p>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li><strong>Render</strong> — application hosting.</li>
          <li><strong>Neon</strong> — managed PostgreSQL database hosting.</li>
          <li><strong>Brevo</strong> — email delivery for setup-request notifications.</li>
          <li><strong>Razorpay</strong> — payment processing in the business&apos;s own account, when enabled.</li>
          <li><strong>Meta WhatsApp Cloud API</strong> — WhatsApp messages, when enabled.</li>
          <li><strong>OpenAI or Anthropic</strong> — AI assistant replies, only when enabled by the business.</li>
          <li><strong>Cloudflare</strong> — DNS for custom domains.</li>
        </ul>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">Business customers and end customers</h2>
        <p className="mt-2">
          Each business using SlotWise controls the customer and booking data in its own deployment.
          That business decides why the data is collected and is responsible for its own notices and
          consents. We process that data only to operate the service for the business. If you are a
          customer of a business using SlotWise, please contact that business first about your
          bookings; we will help them respond to your request.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">Retention and security</h2>
        <p className="mt-2">
          Setup-request records are kept for as long as needed to respond and maintain business
          records. Business data is kept while the deployment is active and for the agreed wind-down
          window after cancellation, so it can be exported. Passwords are stored as bcrypt hashes.
          Access to deployments and databases is restricted to the people who operate the service.
          No internet transmission is completely secure, so we cannot guarantee absolute security.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">Your choices</h2>
        <p className="mt-2">
          You can ask to access, correct, or delete personal data we hold about you, or withdraw
          consent to be contacted about a setup request, by emailing us. We may need to verify your
          identity and may retain records where the law requires it. If you are unhappy with our
          response, you can approach the appropriate consumer or data-protection authority in India.
        </p>
      </section>

      <section>
        <h2 className="display text-xl text-foreground">Changes</h2>
        <p className="mt-2">
          We may update this policy as the product or law changes. The &ldquo;last updated&rdquo;
          date shows when it changed; material changes affecting existing clients will be shared by
          email.
        </p>
      </section>
    </LegalShell>
  );
}
