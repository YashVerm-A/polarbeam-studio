import Link from "next/link";
import { ArrowLeft, Clock3 } from "lucide-react";
import { isClientMode, salesEmail, salesWhatsapp, siteName } from "@/lib/site";

export function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  const client = isClientMode();
  const name = siteName();
  const email = salesEmail();
  const whatsapp = salesWhatsapp();

  return (
    <main className="min-h-screen bg-cream">
      <header className="border-b bg-card/50">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-ink text-cream">
              <Clock3 className="h-4 w-4" />
            </span>
            <span className="font-display text-xl">{client ? name : "SlotWise"}</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {client ? "Back to booking" : "Back to home"}
          </Link>
        </div>
      </header>

      <article className="container max-w-3xl py-10 sm:py-14">
        <p className="eyebrow">Legal</p>
        <h1 className="display mt-3 text-4xl leading-tight sm:text-5xl">{title}</h1>
        <p className="mt-2 text-xs text-muted-foreground">Last updated: {updated}</p>
        <div className="legal-prose mt-8 space-y-7 text-sm leading-relaxed text-foreground/80">
          {children}
        </div>

        <footer className="mt-12 rounded-2xl border bg-card p-5 text-xs leading-relaxed text-muted-foreground">
          <p className="font-semibold text-foreground">Questions?</p>
          <p className="mt-1">
            Contact Polarbeam Studio (freelance practice of Yash Verma, India) at{" "}
            <a href={`mailto:${email}`} className="font-medium text-foreground underline underline-offset-2">
              {email}
            </a>{" "}
            or WhatsApp{" "}
            <a
              href={`https://wa.me/${whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-foreground underline underline-offset-2"
            >
              +91 {whatsapp.slice(2, 7)} {whatsapp.slice(7)}
            </a>
            .
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/privacy" className="hover:text-foreground">
              Privacy policy
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Terms of service
            </Link>
            <Link href="/refund-policy" className="hover:text-foreground">
              Refund policy
            </Link>
          </div>
        </footer>
      </article>
    </main>
  );
}
