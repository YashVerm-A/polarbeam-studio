import { z } from "zod";

export const phoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s()-]/g, ""))
  .refine((value) => /^(\+91|91)?[6-9]\d{9}$/.test(value), "Enter a valid Indian mobile number")
  .transform((value) => {
    const digits = value.replace(/^(\+91|91)/, "");
    return `+91${digits}`;
  });

export const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const availabilityQuerySchema = z.object({
  slug: z.string().min(1),
  serviceId: z.string().min(1),
  date: dateKeySchema,
  staffId: z.string().optional(),
});

export const createBookingSchema = z.object({
  slug: z.string().min(1),
  serviceId: z.string().min(1),
  staffId: z.string().min(1),
  startAt: z.string().datetime({ offset: true }),
  name: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  email: z.string().email().optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  source: z.enum(["PUBLIC", "AI", "WHATSAPP", "DASHBOARD"]).optional(),
});

export const chatSchema = z.object({
  slug: z.string().min(1),
  sessionId: z.string().optional(),
  message: z.string().trim().min(1).max(1200),
  phone: phoneSchema.optional(),
});

export const paymentCaptureSchema = z.object({
  provider: z.enum(["MOCK", "RAZORPAY"]).default("MOCK"),
  payFull: z.boolean().optional().default(false),
  razorpayOrderId: z.string().optional(),
  razorpayPaymentId: z.string().optional(),
  razorpaySignature: z.string().optional(),
});

export const serviceInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(400).optional().or(z.literal("")),
  durationMin: z.coerce.number().int().min(5).max(480),
  bufferBeforeMin: z.coerce.number().int().min(0).max(120).default(0),
  bufferAfterMin: z.coerce.number().int().min(0).max(120).default(0),
  priceInr: z.coerce.number().int().min(0).max(500000),
  depositPercent: z.coerce.number().int().min(0).max(100).nullable().optional(),
  active: z.coerce.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const staffInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  title: z.string().trim().max(80).optional().or(z.literal("")),
  bio: z.string().trim().max(400).optional().or(z.literal("")),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0C6B5D"),
  active: z.coerce.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  serviceIds: z.array(z.string()).default([]),
  hours: z
    .array(
      z.object({
        dayOfWeek: z.coerce.number().int().min(0).max(6),
        startMinute: z.coerce.number().int().min(0).max(1439),
        endMinute: z.coerce.number().int().min(1).max(1440),
      }),
    )
    .default([]),
});

export const settingsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  tagline: z.string().trim().max(120).optional().or(z.literal("")),
  description: z.string().trim().max(600).optional().or(z.literal("")),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  phone: z.string().trim().min(6).max(20),
  email: z.string().email(),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  slotIntervalMin: z.coerce.number().int().min(5).max(60),
  depositPercent: z.coerce.number().int().min(0).max(100),
  cancellationWindowHours: z.coerce.number().int().min(0).max(168),
  refundPolicy: z.string().trim().min(10).max(800),
  whatsappDisplayPhone: z.string().trim().max(20).optional().or(z.literal("")),
  faqs: z
    .array(z.object({ question: z.string().trim().min(2).max(200), answer: z.string().trim().min(2).max(500) }))
    .max(20)
    .default([]),
});

export const bookingStatusSchema = z.object({
  status: z.enum(["CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED"]),
  reason: z.string().trim().max(300).optional(),
});

export const whatsappSimulateSchema = z.object({
  phone: phoneSchema,
  message: z.string().trim().min(1).max(1200),
});

export const messageRunSchema = z.object({
  kind: z.enum(["due", "winback"]).default("due"),
});

export const analyticsQuerySchema = z.object({
  days: z.coerce.number().int().min(7).max(180).default(30),
});
