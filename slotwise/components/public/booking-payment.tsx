"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatInr } from "@/lib/utils";

type Checkout = {
  provider: "MOCK" | "RAZORPAY";
  amountInr: number;
  orderId?: string;
  keyId?: string;
} | null;

export function BookingPayment({
  slug,
  token,
  depositInr,
  amountInr,
  checkout,
  brandColor,
  businessName,
  serviceName,
  customerName,
  customerPhone,
  customerEmail,
}: {
  slug: string;
  token: string;
  depositInr: number;
  amountInr: number;
  checkout: Checkout;
  brandColor: string;
  businessName: string;
  serviceName: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
}) {
  const router = useRouter();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay(payFull: boolean) {
    setPaying(true);
    setError(null);
    try {
      const response = await fetch(`/api/public/bookings/${token}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "MOCK", payFull }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Payment could not be completed.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Payment could not be completed.");
      setPaying(false);
    }
  }

  async function payWithRazorpay() {
    if (!checkout?.orderId || !checkout.keyId) {
      setError("Razorpay is not configured for this booking.");
      return;
    }
    const win = window as unknown as {
      Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
    };
    if (!win.Razorpay) {
      try {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Could not load Razorpay checkout."));
          document.body.appendChild(script);
        });
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not load Razorpay checkout.");
        return;
      }
    }
    if (!win.Razorpay) return;

    setPaying(true);
    setError(null);
    const instance = new win.Razorpay({
      key: checkout.keyId,
      amount: checkout.amountInr * 100,
      currency: "INR",
      name: businessName,
      description: serviceName,
      order_id: checkout.orderId,
      prefill: { name: customerName, contact: customerPhone, email: customerEmail ?? "" },
      theme: { color: brandColor },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        try {
          const result = await fetch(`/api/public/bookings/${token}/pay`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              provider: "RAZORPAY",
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          });
          const data = (await result.json()) as { error?: string };
          if (!result.ok) throw new Error(data.error ?? "Payment verification failed.");
          router.refresh();
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Payment verification failed.");
          setPaying(false);
        }
      },
      modal: { ondismiss: () => setPaying(false) },
    });
    instance.open();
  }

  return (
    <div className="rounded-2xl border-2 border-dashed border-foreground/15 bg-background/60 p-4">
      {checkout?.provider === "RAZORPAY" ? (
        <>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Razorpay checkout</p>
              <p className="text-[10px] text-muted-foreground">UPI, cards, and netbanking</p>
            </div>
            <span className="rounded-full border bg-card px-2 py-1 text-[10px] font-semibold text-muted-foreground">LIVE</span>
          </div>
          <Button type="button" className="mt-3 w-full" onClick={payWithRazorpay} disabled={paying}>
            {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Pay {formatInr(depositInr)} deposit <ArrowRight className="h-4 w-4" /></>}
          </Button>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink text-cream"><Sparkles className="h-3.5 w-3.5" /></span>
              <div>
                <p className="text-xs font-semibold">Mock UPI payment</p>
                <p className="text-[10px] text-muted-foreground">No money moves in demo mode</p>
              </div>
            </div>
            <span className="rounded-full border bg-card px-2 py-1 text-[10px] font-semibold text-muted-foreground">DEMO</span>
          </div>
          <p className="mt-3 rounded-lg bg-card px-3 py-2 text-center text-xs font-medium tabular">
            {slug}@mockupi · {formatInr(depositInr)}
          </p>
          <Button type="button" data-testid="pay-deposit" className="mt-3 w-full" onClick={() => pay(false)} disabled={paying}>
            {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Pay {formatInr(depositInr)} deposit <ArrowRight className="h-4 w-4" /></>}
          </Button>
          <Button type="button" variant="outline" className="mt-2 w-full" onClick={() => pay(true)} disabled={paying}>
            Pay full {formatInr(amountInr)} instead
          </Button>
        </>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-600/20 bg-red-600/[0.06] px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
      <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" /> Payments are captured by the server. In live mode, Razorpay signatures are verified before confirming.
      </p>
    </div>
  );
}
