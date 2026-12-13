import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/manrope";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: {
    default: "SlotWise — bookings, reminders, and an AI front desk",
    template: "%s · SlotWise",
  },
  description:
    "SlotWise is an AI-powered booking and customer-support platform for salons, clinics, gyms, tutors, and studios in India. Live slots, UPI deposits, WhatsApp reminders, and no-show protection.",
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3100"),
  openGraph: {
    title: "SlotWise — bookings, reminders, and an AI front desk",
    description:
      "A multi-tenant booking platform for Indian appointment businesses. Public booking page, WhatsApp assistant, deposits, reminders, and analytics.",
    type: "website",
  },
};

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
