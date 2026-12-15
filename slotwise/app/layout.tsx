import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/manrope";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { appUrl, isClientMode, siteName } from "@/lib/site";

export function generateMetadata(): Metadata {
  const name = siteName();
  const client = isClientMode();
  const title = client
    ? `${name} — Book an appointment`
    : "SlotWise — bookings, reminders, and an AI front desk";
  const description = client
    ? `Book an appointment online at ${name}. Pick a service, choose a time, and get instant confirmation.`
    : "SlotWise is an AI-powered booking and customer-support platform for salons, clinics, gyms, tutors, and studios in India. Live slots, UPI deposits, WhatsApp reminders, and no-show protection.";

  return {
    title: {
      default: title,
      template: `%s · ${name}`,
    },
    description,
    applicationName: name,
    metadataBase: new URL(appUrl()),
    openGraph: {
      title,
      description,
      siteName: name,
      type: "website",
      url: appUrl(),
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#F7F2E9",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
