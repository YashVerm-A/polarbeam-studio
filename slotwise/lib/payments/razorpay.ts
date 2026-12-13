import { createHmac, timingSafeEqual } from "crypto";
import { ApiError } from "@/lib/auth-guard";

const RAZORPAY_API = "https://api.razorpay.com/v1";

export function paymentsMode() {
  return process.env.PAYMENTS_MODE === "live" ? "live" : "mock";
}

export function razorpayKeyId() {
  return process.env.RAZORPAY_KEY_ID ?? "";
}

function authHeader() {
  const key = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key || !secret) {
    throw new ApiError(503, "Razorpay keys are not configured. Set PAYMENTS_MODE=mock or add credentials.");
  }
  return `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`;
}

export async function createRazorpayOrder(input: {
  amountInr: number;
  receipt: string;
  notes?: Record<string, string>;
}) {
  const response = await fetch(`${RAZORPAY_API}/orders`, {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amountInr * 100,
      currency: "INR",
      receipt: input.receipt,
      notes: input.notes ?? {},
      payment_capture: 1,
    }),
  });

  const json = (await response.json().catch(() => ({}))) as {
    id?: string;
    amount?: number;
    error?: { description?: string };
  };

  if (!response.ok || !json.id) {
    throw new ApiError(502, json.error?.description ?? "Razorpay could not create the order.");
  }
  return { orderId: json.id, amountInr: Math.round((json.amount ?? input.amountInr * 100) / 100) };
}

export function verifyCheckoutSignature(input: {
  orderId: string;
  paymentId: string;
  signature: string;
}) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = createHmac("sha256", secret)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(input.signature));
  } catch {
    return false;
  }
}

export function verifyRazorpayWebhook(rawBody: string, signature: string | null) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  if (!signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export async function refundRazorpayPayment(paymentId: string, amountInr: number) {
  const response = await fetch(`${RAZORPAY_API}/payments/${paymentId}/refund`, {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountInr * 100,
      speed: "normal",
      notes: { reason: "booking_cancellation" },
    }),
  });
  const json = (await response.json().catch(() => ({}))) as {
    id?: string;
    error?: { description?: string };
  };
  if (!response.ok || !json.id) {
    throw new ApiError(502, json.error?.description ?? "Razorpay refund failed.");
  }
  return json.id;
}
