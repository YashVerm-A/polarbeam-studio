/**
 * SlotWise demo seed.
 *
 * Two tenants, six weeks of appointments around today, realistic Indian
 * customers, payments, and a WhatsApp message log. The seed is deterministic
 * (seeded PRNG) and idempotent: re-running it removes and rebuilds the two demo
 * businesses without touching anything else.
 *
 *   pnpm db:seed
 */
import { Prisma, PrismaClient } from "@prisma/client";
import type {
  BookingSource,
  BookingStatus,
  MessageKind,
  PaymentProvider,
  PaymentStatus,
  RiskLevel,
} from "@prisma/client";
import { hash } from "bcryptjs";
import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";
import { addDaysToKey, dateLabel, endOfDayUtc, localDateTimeToUtc, startOfDayUtc, timeLabel, todayKey, weekdayOfKey } from "../lib/time";
import { HIGH_RISK_MIN_DEPOSIT_PERCENT, scoreBookingRisk } from "../lib/risk/score";

// `prisma db seed` injects env vars, but `pnpm db:seed` runs tsx directly.
try {
  loadEnvFile(".env");
} catch {
  // Already provided by the shell, Docker, or Prisma.
}

const prisma = new PrismaClient();

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const TZ = "Asia/Kolkata";
const APP_URL = process.env.APP_URL ?? "http://localhost:3100";

/* -------------------------------------------------------------------------- */
/* Demo definitions                                                           */
/* -------------------------------------------------------------------------- */

type ServiceDef = {
  key: string;
  name: string;
  description: string;
  durationMin: number;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  priceInr: number;
  depositPercent?: number;
  weight: number;
};

type Hours = { dayOfWeek: number; startMinute: number; endMinute: number };

type StaffDef = {
  key: string;
  name: string;
  title: string;
  bio: string;
  color: string;
  serviceKeys: string[];
  hours: Hours[];
};

type TenantDef = {
  seed: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  brandColor: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  depositPercent: number;
  cancellationWindowHours: number;
  refundPolicy: string;
  faqs: { question: string; answer: string }[];
  owner: { name: string; email: string };
  services: ServiceDef[];
  staff: StaffDef[];
  customers: { name: string; phone: string; email?: string; optOut?: boolean }[];
  holidays: { offset: number; staffKey?: string; reason: string }[];
};

const weekdays = (start: number, end: number): Hours[] =>
  [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, startMinute: start, endMinute: end }));

const salonHours = (start: number, end: number, sundayEnd = end): Hours[] => [
  ...[2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, startMinute: start, endMinute: end })),
  { dayOfWeek: 0, startMinute: start, endMinute: sundayEnd },
];

const SALON: TenantDef = {
  seed: 20241211,
  slug: "demo-salon",
  name: "Glow & Co.",
  tagline: "Hair, colour & skin in Bandra West",
  description:
    "A neighbourhood salon in Bandra West for cuts, colour, keratin, glow facials, and bridal styling. Senior stylists, honest pricing, and a booking page that answers instantly in English or Hinglish.",
  brandColor: "#B04A32",
  phone: "+91 98200 41122",
  email: "hello@glowandco.test",
  address: "14 Turner Road, Bandra West, Mumbai 400050",
  city: "Mumbai",
  depositPercent: 20,
  cancellationWindowHours: 24,
  refundPolicy:
    "Cancel or reschedule at least 24 hours before your appointment for a full refund of the deposit. Cancellations within 24 hours forfeit the deposit. Colour and bridal bookings need a 30% deposit.",
  faqs: [
    {
      question: "Do you have parking?",
      answer: "Yes — two bays behind the building on Turner Road, plus paid street parking after 7pm.",
    },
    {
      question: "Which colour brands do you use?",
      answer: "We use L'Oréal Professionnel and Wella for all colour, balayage, and keratin services.",
    },
    {
      question: "Can I bring a reference photo?",
      answer: "Absolutely. Send it on WhatsApp after booking and your stylist will review it before you arrive.",
    },
    {
      question: "Is there a bridal trial?",
      answer: "Yes, a 60-minute trial is included in the bridal package if booked at least 14 days in advance.",
    },
    {
      question: "Do you work on Mondays?",
      answer: "The salon is closed on Mondays. We are open Tuesday to Sunday, 10am to 8pm, and Sunday until 6pm.",
    },
  ],
  owner: { name: "Naina Kapoor", email: "owner@demo-salon.test" },
  services: [
    {
      key: "haircut",
      name: "Signature haircut & finish",
      description: "Consultation, wash, precision cut, and blow-dry finish with a senior stylist.",
      durationMin: 45,
      bufferBeforeMin: 0,
      bufferAfterMin: 10,
      priceInr: 850,
      weight: 34,
    },
    {
      key: "beard",
      name: "Beard sculpt & hot towel",
      description: "Shape, fade, razor lines, and a hot towel finish.",
      durationMin: 30,
      bufferBeforeMin: 0,
      bufferAfterMin: 10,
      priceInr: 450,
      weight: 14,
    },
    {
      key: "colour",
      name: "Balayage / global colour",
      description: "Full colour or hand-painted balayage, toner, and gloss. Includes a strand test.",
      durationMin: 150,
      bufferBeforeMin: 15,
      bufferAfterMin: 15,
      priceInr: 4800,
      depositPercent: 30,
      weight: 18,
    },
    {
      key: "keratin",
      name: "Keratin smoothening",
      description: "Frizz control and shine for 10–12 weeks, tailored to your hair type.",
      durationMin: 180,
      bufferBeforeMin: 15,
      bufferAfterMin: 15,
      priceInr: 6500,
      weight: 10,
    },
    {
      key: "facial",
      name: "Glow facial",
      description: "Double cleanse, exfoliation, extraction if needed, mask, and SPF finish.",
      durationMin: 60,
      bufferBeforeMin: 10,
      bufferAfterMin: 10,
      priceInr: 1800,
      weight: 16,
    },
    {
      key: "bridal",
      name: "Bridal hair & makeup",
      description: "Trial-tested bridal look with airbrush makeup, lashes, and dupatta setting.",
      durationMin: 180,
      bufferBeforeMin: 30,
      bufferAfterMin: 30,
      priceInr: 12000,
      depositPercent: 30,
      weight: 8,
    },
  ],
  staff: [
    {
      key: "aisha",
      name: "Aisha Khan",
      title: "Senior stylist & colourist",
      bio: "12 years behind the chair. Balayage, corrective colour, and curly cuts. Speaks English and Hindi.",
      color: "#B04A32",
      serviceKeys: ["haircut", "colour", "keratin", "bridal"],
      hours: salonHours(600, 1200, 1080),
    },
    {
      key: "rohan",
      name: "Rohan Mehta",
      title: "Stylist & barber",
      bio: "Precision fades, beard sculpting, and men's styling. Loves a clean side part.",
      color: "#0C6B5D",
      serviceKeys: ["haircut", "beard", "colour"],
      hours: salonHours(660, 1200, 1080),
    },
    {
      key: "priya",
      name: "Priya Nair",
      title: "Skin & bridal artist",
      bio: "Facials, bridal makeup, and pre-wedding skin plans. Ten years of wedding-season experience.",
      color: "#8A5A2B",
      serviceKeys: ["facial", "bridal"],
      hours: [
        ...weekdays(600, 1140).filter((row) => row.dayOfWeek >= 3),
        { dayOfWeek: 0, startMinute: 600, endMinute: 1080 },
      ],
    },
  ],
  customers: [
    { name: "Ananya Iyer", phone: "9820011001", email: "ananya.iyer@example.com" },
    { name: "Rahul Verma", phone: "9820011002" },
    { name: "Sneha Patil", phone: "9820011003", email: "sneha.patil@example.com" },
    { name: "Aditya Rao", phone: "9820011004" },
    { name: "Ishita Bose", phone: "9820011005" },
    { name: "Karan Malhotra", phone: "9820011006" },
    { name: "Divya Nair", phone: "9820011007", email: "divya.nair@example.com" },
    { name: "Arjun Menon", phone: "9820011008" },
    { name: "Pooja Desai", phone: "9820011009" },
    { name: "Vikram Singh", phone: "9820011010" },
    { name: "Tara Kulkarni", phone: "9820011011" },
    { name: "Rohan Gupta", phone: "9820011012" },
    { name: "Zoya Khan", phone: "9820011013" },
    { name: "Siddharth Jain", phone: "9820011014" },
    { name: "Neha Joshi", phone: "9820011015" },
    { name: "Aman Chopra", phone: "9820011016" },
    { name: "Riya Sen", phone: "9820011017", email: "riya.sen@example.com" },
    { name: "Dev Patel", phone: "9820011018" },
    { name: "Lakshmi Reddy", phone: "9820011019" },
    { name: "Farhan Ali", phone: "9820011020", optOut: true },
    { name: "Mira D'Souza", phone: "9820011021" },
    { name: "Nakul Bhatia", phone: "9820011022" },
    { name: "Shruti Kamat", phone: "9820011023" },
    { name: "Yash Thakkar", phone: "9820011024" },
  ],
  holidays: [
    { offset: 4, staffKey: "priya", reason: "Personal leave" },
    { offset: 9, reason: "Team training day" },
  ],
};

const CLINIC: TenantDef = {
  seed: 778899,
  slug: "demo-clinic",
  name: "Twine Health",
  tagline: "Dermatology, dental & physio in Indiranagar",
  description:
    "A multi-specialty neighbourhood clinic in Indiranagar with dermatology, dental, general medicine, and physiotherapy under one roof. Same-day appointments whenever the schedule allows.",
  brandColor: "#0F5B6E",
  phone: "+91 98450 33221",
  email: "care@twinehealth.test",
  address: "220 12th Main Road, Indiranagar, Bengaluru 560038",
  city: "Bengaluru",
  depositPercent: 20,
  cancellationWindowHours: 12,
  refundPolicy:
    "Cancel at least 12 hours before your appointment for a full refund of the deposit. Later cancellations forfeit the deposit. Consultation fees are adjusted against any treatment taken within 7 days.",
  faqs: [
    {
      question: "Do you accept insurance?",
      answer: "We provide itemised invoices and digital prescriptions for reimbursement. We are not a cashless network clinic.",
    },
    {
      question: "Where exactly are you located?",
      answer: "220 12th Main Road, Indiranagar, above the bakery. Two minutes from Indiranagar metro station.",
    },
    {
      question: "Can I get a sick note for work?",
      answer: "Yes, a doctor can issue one after a consultation if it is medically appropriate.",
    },
    {
      question: "How long does a skin consultation take?",
      answer: "About 30 minutes. Please come without makeup if possible and bring a list of products you currently use.",
    },
    {
      question: "Do you do home sample collection?",
      answer: "Full-body health checks include home sample collection within 5 km of the clinic, scheduled after payment.",
    },
  ],
  owner: { name: "Dr. Vikram Shah", email: "owner@demo-clinic.test" },
  services: [
    {
      key: "consult",
      name: "General consultation",
      description: "A 20-minute consultation with a general physician, including a digital prescription.",
      durationMin: 20,
      bufferBeforeMin: 0,
      bufferAfterMin: 5,
      priceInr: 600,
      weight: 26,
    },
    {
      key: "dental",
      name: "Dental cleaning & polish",
      description: "Scaling, polishing, and a fluoride finish with a dentist.",
      durationMin: 45,
      bufferBeforeMin: 5,
      bufferAfterMin: 10,
      priceInr: 1500,
      weight: 16,
    },
    {
      key: "skin",
      name: "Skin consultation",
      description: "Dermatology consult for acne, pigmentation, hair fall, or allergy. Includes a treatment plan.",
      durationMin: 30,
      bufferBeforeMin: 0,
      bufferAfterMin: 10,
      priceInr: 900,
      weight: 22,
    },
    {
      key: "physio",
      name: "Physiotherapy session",
      description: "Assessment and manual therapy for back, neck, knee, or sports injuries.",
      durationMin: 45,
      bufferBeforeMin: 0,
      bufferAfterMin: 10,
      priceInr: 1200,
      weight: 18,
    },
    {
      key: "health",
      name: "Full body health check",
      description: "60-minute physician review with CBC, sugar, lipids, liver, kidney, and thyroid tests.",
      durationMin: 60,
      bufferBeforeMin: 10,
      bufferAfterMin: 10,
      priceInr: 2500,
      weight: 10,
    },
    {
      key: "vaccine",
      name: "Vaccination",
      description: "Adult flu, HPV, hepatitis, or tetanus vaccination with a nurse and doctor review.",
      durationMin: 15,
      bufferBeforeMin: 0,
      bufferAfterMin: 15,
      priceInr: 350,
      weight: 8,
    },
    {
      key: "rootcanal",
      name: "Root canal (single sitting)",
      description: "Single-sitting root canal with rotary instruments and a temporary crown.",
      durationMin: 75,
      bufferBeforeMin: 10,
      bufferAfterMin: 15,
      priceInr: 4500,
      depositPercent: 25,
      weight: 8,
    },
  ],
  staff: [
    {
      key: "kavya",
      name: "Dr. Kavya Rao",
      title: "Dermatologist",
      bio: "MD Dermatology. Acne, pigmentation, hair loss, and paediatric skin concerns. English, Hindi, Kannada.",
      color: "#0F5B6E",
      serviceKeys: ["skin", "consult"],
      hours: weekdays(600, 1080),
    },
    {
      key: "arjun",
      name: "Dr. Arjun Sethi",
      title: "General physician",
      bio: "MBBS, MD Internal Medicine. Fevers, diabetes, thyroid, preventive health checks, and vaccinations.",
      color: "#B04A32",
      serviceKeys: ["consult", "health", "vaccine"],
      hours: weekdays(540, 1020),
    },
    {
      key: "nikhil",
      name: "Dr. Nikhil Bansal",
      title: "Dentist",
      bio: "BDS, MDS Conservative Dentistry. Cleanings, fillings, root canals, and whitening.",
      color: "#4A6FA5",
      serviceKeys: ["dental", "rootcanal"],
      hours: weekdays(600, 1080),
    },
    {
      key: "meera",
      name: "Meera Joshi",
      title: "Physiotherapist",
      bio: "MPT Orthopaedics. Back and neck pain, post-surgical rehab, and sports injuries.",
      color: "#7A5C3E",
      serviceKeys: ["physio"],
      hours: weekdays(540, 1140),
    },
  ],
  customers: [
    { name: "Suresh Kumar", phone: "9845022001", email: "suresh.kumar@example.com" },
    { name: "Priya Menon", phone: "9845022002" },
    { name: "Amit Banerjee", phone: "9845022003" },
    { name: "Kavita Rao", phone: "9845022004", email: "kavita.rao@example.com" },
    { name: "Nikhil Shetty", phone: "9845022005" },
    { name: "Ritu Sharma", phone: "9845022006" },
    { name: "Sanjay Pillai", phone: "9845022007" },
    { name: "Deepa Krishnan", phone: "9845022008", email: "deepa.k@example.com" },
    { name: "Manish Agarwal", phone: "9845022009" },
    { name: "Anjali Hegde", phone: "9845022010" },
    { name: "Varun Das", phone: "9845022011" },
    { name: "Shalini Verma", phone: "9845022012" },
    { name: "Rakesh Patel", phone: "9845022013" },
    { name: "Sunita Joshi", phone: "9845022014" },
    { name: "Imran Shaikh", phone: "9845022015", optOut: true },
    { name: "Aparna Rao", phone: "9845022016" },
    { name: "Gaurav Mehta", phone: "9845022017" },
    { name: "Nandini Iyer", phone: "9845022018" },
    { name: "Vivek Nair", phone: "9845022019" },
    { name: "Pallavi Deshpande", phone: "9845022020" },
    { name: "Rohit Kulkarni", phone: "9845022021" },
    { name: "Sana Qureshi", phone: "9845022022" },
  ],
  holidays: [
    { offset: 6, reason: "Equipment maintenance" },
    { offset: 8, staffKey: "meera", reason: "Physio conference" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;

function pick<T>(rng: Rng, items: T[]): T {
  return items[Math.floor(rng() * items.length)]!;
}

function shuffle<T>(rng: Rng, items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function minutesBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / MINUTE_MS);
}

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * MINUTE_MS);
}

function inr(amount: number) {
  return `₹${new Intl.NumberFormat("en-IN").format(amount)}`;
}

function firstName(name: string) {
  return name.split(" ")[0]!;
}

function bookingBody(
  kind: MessageKind,
  tenantName: string,
  address: string | null,
  customerName: string,
  serviceName: string,
  startAt: Date,
  amountInr: number,
): string {
  const day = dateLabel(startAt, TZ);
  const time = timeLabel(startAt, TZ);
  switch (kind) {
    case "CONFIRMATION":
      return `Hi ${firstName(customerName)}, your ${serviceName} at ${tenantName} is confirmed for ${day} at ${time}. Amount ${inr(amountInr)}.${address ? ` Address: ${address}.` : ""} Reply STOP to opt out.`;
    case "REMINDER_24H":
      return `Reminder: ${firstName(customerName)}, you have ${serviceName} at ${tenantName} tomorrow, ${day} at ${time}. Reply STOP to opt out.`;
    case "REMINDER_2H":
      return `See you soon, ${firstName(customerName)}! Your ${serviceName} at ${tenantName} is at ${time} today. Reply STOP to opt out.`;
    case "REMINDER_EXTRA":
      return `A quick extra reminder for your ${serviceName} at ${tenantName} on ${day} at ${time}. If you can't make it, please cancel so someone else can take the slot.`;
    case "REVIEW_REQUEST":
      return `Thanks for visiting ${tenantName}, ${firstName(customerName)}. How was your ${serviceName}? Reply with a rating or a few words — we read every message.`;
    case "WINBACK":
      return `We miss you at ${tenantName}, ${firstName(customerName)}. It's been a while since your last ${serviceName}. Reply BOOK and we'll find you a slot.`;
    case "AUTO_REPLY":
      return `Thanks ${firstName(customerName)}, we've received your message.`;
    default:
      return "";
  }
}

const TEMPLATE_NAME: Record<MessageKind, string> = {
  CONFIRMATION: "booking_confirmation",
  REMINDER_24H: "booking_reminder_24h",
  REMINDER_2H: "booking_reminder_2h",
  REMINDER_EXTRA: "booking_reminder_extra",
  REVIEW_REQUEST: "post_visit_review",
  WINBACK: "winback_offer",
  AUTO_REPLY: "auto_reply",
  MANUAL: "manual_message",
};

type CustomerState = {
  key: string;
  id: string;
  name: string;
  phone: string;
  optOut: boolean;
  completed: number;
  noShows: number;
  cancellations: number;
  lastCompletedService: string | null;
  hasFuture: boolean;
};

type BookingSeedResult = {
  bookings: number;
  revenue: number;
  highRisk: number;
};

/* -------------------------------------------------------------------------- */
/* Seed                                                                       */
/* -------------------------------------------------------------------------- */

async function resetDemoTenants() {
  const tenants = await prisma.tenant.findMany({
    where: { slug: { in: [SALON.slug, CLINIC.slug] } },
    select: { id: true },
  });
  const ids = tenants.map((tenant) => tenant.id);
  if (ids.length === 0) return;

  await prisma.$transaction([
    prisma.message.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.payment.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.booking.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.aiMessage.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.aiSession.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.webhookEvent.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.workingHours.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.holiday.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.customer.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.service.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.staff.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.user.deleteMany({ where: { tenantId: { in: ids } } }),
    prisma.tenant.deleteMany({ where: { id: { in: ids } } }),
  ]);
}

async function seedTenant(def: TenantDef, passwordHash: string, today: string, now: Date): Promise<BookingSeedResult> {
  const rng = mulberry32(def.seed);

  const tenant = await prisma.tenant.create({
    data: {
      slug: def.slug,
      name: def.name,
      tagline: def.tagline,
      description: def.description,
      brandColor: def.brandColor,
      phone: def.phone,
      email: def.email,
      address: def.address,
      city: def.city,
      timezone: TZ,
      currency: "INR",
      slotIntervalMin: 15,
      depositPercent: def.depositPercent,
      cancellationWindowHours: def.cancellationWindowHours,
      refundPolicy: def.refundPolicy,
      whatsappDisplayPhone: def.phone,
      faqs: def.faqs,
    },
  });

  await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: def.owner.email,
      name: def.owner.name,
      passwordHash,
      role: "OWNER",
    },
  });

  // Services ---------------------------------------------------------------
  const services = new Map<string, { id: string; def: ServiceDef }>();
  for (const [index, service] of def.services.entries()) {
    const created = await prisma.service.create({
      data: {
        tenantId: tenant.id,
        name: service.name,
        description: service.description,
        durationMin: service.durationMin,
        bufferBeforeMin: service.bufferBeforeMin,
        bufferAfterMin: service.bufferAfterMin,
        priceInr: service.priceInr,
        depositPercent: service.depositPercent ?? null,
        active: true,
        sortOrder: index,
      },
    });
    services.set(service.key, { id: created.id, def: service });
  }

  // Staff and hours --------------------------------------------------------
  const staff = new Map<
    string,
    { id: string; def: StaffDef; hours: Hours[] }
  >();
  for (const [index, member] of def.staff.entries()) {
    const created = await prisma.staff.create({
      data: {
        tenantId: tenant.id,
        name: member.name,
        title: member.title,
        bio: member.bio,
        color: member.color,
        active: true,
        sortOrder: index,
      },
    });
    staff.set(member.key, { id: created.id, def: member, hours: member.hours });
  }

  await prisma.workingHours.createMany({
    data: def.staff.flatMap((member) =>
      member.hours.map((hours) => ({
        tenantId: tenant.id,
        staffId: staff.get(member.key)!.id,
        dayOfWeek: hours.dayOfWeek,
        startMinute: hours.startMinute,
        endMinute: hours.endMinute,
      })),
    ),
  });

  await prisma.staffService.createMany({
    data: def.staff.flatMap((member) =>
      member.serviceKeys.map((serviceKey) => ({
        staffId: staff.get(member.key)!.id,
        serviceId: services.get(serviceKey)!.id,
      })),
    ),
  });

  // Holidays ---------------------------------------------------------------
  const holidayKeys = new Set<string>();
  const staffHolidayKeys = new Map<string, Set<string>>();
  for (const holiday of def.holidays) {
    const key = addDaysToKey(today, holiday.offset);
    if (holiday.staffKey) {
      const set = staffHolidayKeys.get(holiday.staffKey) ?? new Set<string>();
      set.add(key);
      staffHolidayKeys.set(holiday.staffKey, set);
    } else {
      holidayKeys.add(key);
    }
    await prisma.holiday.create({
      data: {
        tenantId: tenant.id,
        staffId: holiday.staffKey ? staff.get(holiday.staffKey)!.id : null,
        date: new Date(`${key}T00:00:00.000Z`),
        reason: holiday.reason,
      },
    });
  }

  // Customers --------------------------------------------------------------
  await prisma.customer.createMany({
    data: def.customers.map((customer, index) => ({
      tenantId: tenant.id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email ?? null,
      optOut: customer.optOut ?? false,
      createdAt: new Date(now.getTime() - (45 + index * 3) * DAY_MS),
    })),
  });
  const customerRows = await prisma.customer.findMany({
    where: { tenantId: tenant.id },
    orderBy: { createdAt: "asc" },
  });
  const customers: CustomerState[] = customerRows.map((customer) => ({
    key: customer.id,
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    optOut: customer.optOut,
    completed: 0,
    noShows: 0,
    cancellations: 0,
    lastCompletedService: null,
    hasFuture: false,
  }));

  // Generated bookings -----------------------------------------------------
  const messages: {
    tenantId: string;
    customerId: string;
    bookingId: string | null;
    kind: MessageKind;
    direction: "INBOUND" | "OUTBOUND";
    status: "QUEUED" | "SENT" | "MOCKED" | "FAILED" | "CANCELLED";
    templateName: string | null;
    body: string;
    scheduledAt: Date | null;
    sentAt: Date | null;
    error: string | null;
    createdAt: Date;
  }[] = [];
  const payments: {
    tenantId: string;
    bookingId: string;
    provider: PaymentProvider;
    providerOrderId: string | null;
    providerPaymentId: string | null;
    amountInr: number;
    status: "CREATED" | "CAPTURED" | "FAILED" | "REFUNDED";
    rawPayload: Prisma.InputJsonValue;
    createdAt: Date;
    updatedAt: Date;
  }[] = [];

  let bookingCount = 0;
  let revenue = 0;
  let highRiskCount = 0;

  const addMessage = (
    customer: CustomerState,
    bookingId: string,
    kind: MessageKind,
    body: string,
    scheduledAt: Date,
    options: { forceStatus?: "QUEUED" | "MOCKED" | "CANCELLED"; sentAt?: Date; error?: string } = {},
  ) => {
    if (!body) return;
    let status: "QUEUED" | "MOCKED" | "CANCELLED";
    if (options.forceStatus) {
      status = options.forceStatus;
    } else if (customer.optOut && kind !== "CONFIRMATION") {
      status = "CANCELLED";
    } else {
      status = scheduledAt.getTime() <= now.getTime() ? "MOCKED" : "QUEUED";
    }
    messages.push({
      tenantId: tenant.id,
      customerId: customer.id,
      bookingId,
      kind,
      direction: "OUTBOUND",
      status,
      templateName: TEMPLATE_NAME[kind],
      body:
        status === "CANCELLED" && customer.optOut
          ? `${body} [not sent — customer opted out]`
          : body,
      scheduledAt,
      sentAt: status === "MOCKED" ? options.sentAt ?? scheduledAt : null,
      error:
        status === "CANCELLED"
          ? options.error ?? "Customer opted out of WhatsApp messages."
          : null,
      createdAt: scheduledAt,
    });
  };

  for (let offset = -30; offset <= 10; offset += 1) {
    const dayKey = addDaysToKey(today, offset);
    if (holidayKeys.has(dayKey)) continue;
    const weekday = weekdayOfKey(dayKey);

    for (const member of def.staff) {
      const staffRow = staff.get(member.key)!;
      if (staffHolidayKeys.get(member.key)?.has(dayKey)) continue;
      const hours = staffRow.hours.find((row) => row.dayOfWeek === weekday);
      if (!hours) continue;

      const offered = def.services.filter((service) => member.serviceKeys.includes(service.key));
      if (offered.length === 0) continue;

      const count =
        offset === 0
          ? 2 + (rng() < 0.4 ? 1 : 0)
          : offset < 0
            ? 1 + (rng() < (weekday === 5 || weekday === 6 ? 0.6 : 0.4) ? 1 : 0)
            : 1 + (rng() < 0.45 ? 1 : 0);

      // Candidate starts every 15 minutes, shuffled to spread the day.
      const candidateStarts = shuffle(
        rng,
        Array.from(
          { length: Math.floor((hours.endMinute - hours.startMinute) / 15) },
          (_, index) => hours.startMinute + index * 15,
        ),
      );

      const accepted: { startMinute: number; blockStartMinute: number; blockEndMinute: number }[] = [];

      for (let index = 0; index < count; index += 1) {
        // Weighted service choice, retried if it does not fit the remaining day.
        let chosenService: ServiceDef | null = null;
        let chosenStart: number | null = null;
        for (let attempt = 0; attempt < 12 && !chosenStart; attempt += 1) {
          const totalWeight = offered.reduce((sum, service) => sum + service.weight, 0);
          let roll = rng() * totalWeight;
          const service = offered.find((candidate) => {
            roll -= candidate.weight;
            return roll <= 0;
          }) ?? offered[0]!;

          for (const startMinute of candidateStarts) {
            const blockStartMinute = startMinute - service.bufferBeforeMin;
            const blockEndMinute = startMinute + service.durationMin + service.bufferAfterMin;
            if (blockStartMinute < hours.startMinute) continue;
            if (blockEndMinute > hours.endMinute) continue;
            const overlaps = accepted.some(
              (entry) =>
                blockStartMinute < entry.blockEndMinute && blockEndMinute > entry.blockStartMinute,
            );
            if (overlaps) continue;
            chosenService = service;
            chosenStart = startMinute;
            break;
          }
        }
        if (!chosenService || chosenStart === null) break;

        const service = chosenService;
        const serviceRow = services.get(service.key)!;
        const startAt = localDateTimeToUtc(dayKey, chosenStart, TZ);
        const endAt = addMinutes(startAt, service.durationMin);
        const blockStart = addMinutes(startAt, -service.bufferBeforeMin);
        const blockEnd = addMinutes(startAt, service.durationMin + service.bufferAfterMin);
        accepted.push({
          startMinute: chosenStart,
          blockStartMinute: chosenStart - service.bufferBeforeMin,
          blockEndMinute: chosenStart + service.durationMin + service.bufferAfterMin,
        });

        const isPast = endAt.getTime() <= now.getTime();
        let status: BookingStatus;
        if (isPast) {
          const roll = rng();
          status = roll < 0.78 ? "COMPLETED" : roll < 0.89 ? "NO_SHOW" : "CANCELLED";
        } else if (rng() < 0.04 && offset <= 2) {
          status = "PENDING_PAYMENT";
        } else {
          status = rng() < 0.06 ? "CANCELLED" : "CONFIRMED";
        }

        // Booking creation time: ahead of the appointment for history, recent
        // for upcoming appointments, and just now for pending checkouts.
        let createdAt: Date;
        if (status === "PENDING_PAYMENT") {
          createdAt = new Date(now.getTime() - (3 + Math.floor(rng() * 7)) * MINUTE_MS);
        } else if (isPast) {
          createdAt = new Date(startAt.getTime() - (8 + rng() * 9 * 24) * 60 * MINUTE_MS);
        } else {
          createdAt = new Date(now.getTime() - (2 + rng() * 60) * 60 * MINUTE_MS);
        }

        const pool =
          rng() < 0.68 ? customers.slice(0, Math.min(14, customers.length)) : customers;
        const existingCustomer = pick(rng, pool);
        const leadTimeHours = minutesBetween(createdAt, startAt) / 60;
        const baseDepositPercent = service.depositPercent ?? def.depositPercent;
        const preliminary = scoreBookingRisk({
          priorNoShows: existingCustomer.noShows,
          priorCompleted: existingCustomer.completed,
          priorCancellations: existingCustomer.cancellations,
          leadTimeHours,
          dayOfWeek: weekday,
          startHour: Math.floor(chosenStart / 60),
          isFirstTime: existingCustomer.completed + existingCustomer.noShows + existingCustomer.cancellations === 0,
        });
        const riskLevel: RiskLevel = preliminary.level;
        const depositPercent =
          riskLevel === "HIGH"
            ? Math.max(baseDepositPercent, HIGH_RISK_MIN_DEPOSIT_PERCENT)
            : baseDepositPercent;
        const depositInr = Math.round((service.priceInr * depositPercent) / 100);

        // Payment state ------------------------------------------------------
        let paymentStatus: PaymentStatus = "UNPAID";
        let provider: PaymentProvider = "MOCK";
        let capturedAmount = 0;
        let refunded = false;
        if (status === "COMPLETED") {
          const roll = rng();
          paymentStatus = roll < 0.62 ? "PAID" : roll < 0.82 ? "DEPOSIT_PAID" : "UNPAID";
          provider = roll > 0.9 ? "CASH" : rng() < 0.55 ? "MOCK" : "RAZORPAY";
        } else if (status === "NO_SHOW") {
          const roll = rng();
          paymentStatus = roll < 0.55 ? "DEPOSIT_PAID" : roll < 0.85 ? "PAID" : "UNPAID";
          provider = rng() < 0.6 ? "MOCK" : "RAZORPAY";
        } else if (status === "CANCELLED") {
          const roll = rng();
          paymentStatus =
            roll < 0.38
              ? "UNPAID"
              : roll < 0.66
                ? "REFUNDED"
                : roll < 0.86
                  ? "DEPOSIT_PAID"
                  : "PARTIALLY_REFUNDED";
          provider = rng() < 0.6 ? "MOCK" : "RAZORPAY";
        } else if (status === "CONFIRMED") {
          const roll = rng();
          paymentStatus = roll < 0.62 ? "DEPOSIT_PAID" : roll < 0.92 ? "PAID" : "UNPAID";
          provider = rng() < 0.55 ? "MOCK" : "RAZORPAY";
        }

        if (paymentStatus === "PAID") capturedAmount = service.priceInr;
        else if (paymentStatus === "DEPOSIT_PAID") capturedAmount = depositInr;
        else if (paymentStatus === "REFUNDED") {
          capturedAmount = depositInr;
          refunded = true;
        } else if (paymentStatus === "PARTIALLY_REFUNDED") {
          capturedAmount = depositInr;
          refunded = true;
        }
        // Mirrors revenueFor() in lib/analytics.ts.
        if (status !== "CANCELLED") {
          if (paymentStatus === "PAID") revenue += service.priceInr;
          else if (paymentStatus === "DEPOSIT_PAID") {
            revenue += status === "COMPLETED" ? service.priceInr : depositInr;
          } else if (status === "COMPLETED") revenue += service.priceInr;
        }

        const sourceRoll = rng();
        const source: BookingSource =
          sourceRoll < 0.42 ? "PUBLIC" : sourceRoll < 0.68 ? "AI" : sourceRoll < 0.9 ? "WHATSAPP" : "DASHBOARD";

        const cancellationReason =
          status === "CANCELLED"
            ? pick(rng, [
                "Customer rescheduled to next week",
                "Travel plans changed",
                "Unwell",
                "Found another slot",
                "Payment window expired",
              ])
            : null;

        const publicToken = randomUUID().replace(/-/g, "");
        const booking = await prisma.booking.create({
          data: {
            publicToken,
            tenantId: tenant.id,
            customerId: existingCustomer.id,
            serviceId: serviceRow.id,
            staffId: staffRow.id,
            startAt,
            endAt,
            blockStart,
            blockEnd,
            status,
            amountInr: service.priceInr,
            depositInr,
            paymentStatus,
            riskScore: preliminary.score,
            riskLevel,
            source,
            notes:
              rng() < 0.12
                ? pick(rng, [
                    "Prefers fragrance-free products.",
                    "First colour appointment — patch test done last week.",
                    "Allergic to ammonia-based colour.",
                    "Requests a quiet chair.",
                    "Coming with a friend.",
                  ])
                : null,
            paymentDueAt:
              status === "PENDING_PAYMENT"
                ? new Date(now.getTime() + (8 + Math.floor(rng() * 8)) * MINUTE_MS)
                : null,
            cancelledAt:
              status === "CANCELLED"
                ? new Date(
                    Math.max(
                      createdAt.getTime() + MINUTE_MS,
                      Math.min(now.getTime() - MINUTE_MS, startAt.getTime() - 2 * 60 * MINUTE_MS),
                    ),
                  )
                : null,
            cancellationReason,
            createdAt,
          },
        });

        bookingCount += 1;
        if (riskLevel === "HIGH") highRiskCount += 1;

        if (paymentStatus !== "UNPAID" && capturedAmount > 0) {
          payments.push({
            tenantId: tenant.id,
            bookingId: booking.id,
            provider,
            providerOrderId:
              provider === "RAZORPAY" ? `order_seed_${publicToken.slice(0, 14)}` : null,
            providerPaymentId:
              provider === "RAZORPAY" ? `pay_seed_${publicToken.slice(14, 28)}` : null,
            amountInr: capturedAmount,
            status: refunded ? "REFUNDED" : "CAPTURED",
            rawPayload: {
              seeded: true,
              kind: paymentStatus,
              ...(refunded ? { refundReason: cancellationReason ?? "Customer cancellation" } : {}),
            },
            createdAt: new Date(createdAt.getTime() + 2 * MINUTE_MS),
            updatedAt: new Date(createdAt.getTime() + 2 * MINUTE_MS),
          });
        }

        // Message lifecycle --------------------------------------------------
        if (status !== "PENDING_PAYMENT") {
          addMessage(
            existingCustomer,
            booking.id,
            "CONFIRMATION",
            bookingBody("CONFIRMATION", def.name, def.address, existingCustomer.name, service.name, startAt, service.priceInr),
            new Date(createdAt.getTime() + MINUTE_MS),
            { forceStatus: "MOCKED", sentAt: new Date(createdAt.getTime() + MINUTE_MS) },
          );
        }

        if (status !== "CANCELLED" && status !== "PENDING_PAYMENT") {
          addMessage(
            existingCustomer,
            booking.id,
            "REMINDER_24H",
            bookingBody("REMINDER_24H", def.name, def.address, existingCustomer.name, service.name, startAt, service.priceInr),
            new Date(startAt.getTime() - 24 * 60 * MINUTE_MS),
          );
          addMessage(
            existingCustomer,
            booking.id,
            "REMINDER_2H",
            bookingBody("REMINDER_2H", def.name, def.address, existingCustomer.name, service.name, startAt, service.priceInr),
            new Date(startAt.getTime() - 2 * 60 * MINUTE_MS),
          );
          if (riskLevel === "HIGH") {
            addMessage(
              existingCustomer,
              booking.id,
              "REMINDER_EXTRA",
              bookingBody("REMINDER_EXTRA", def.name, def.address, existingCustomer.name, service.name, startAt, service.priceInr),
              new Date(startAt.getTime() - 6 * 60 * MINUTE_MS),
            );
          }
          if (status === "COMPLETED") {
            addMessage(
              existingCustomer,
              booking.id,
              "REVIEW_REQUEST",
              bookingBody("REVIEW_REQUEST", def.name, def.address, existingCustomer.name, service.name, startAt, service.priceInr),
              new Date(endAt.getTime() + 3 * 60 * MINUTE_MS),
            );
          }
        }

        // Update lightweight history for the next booking's risk score.
        if (status === "COMPLETED") {
          existingCustomer.completed += 1;
          existingCustomer.lastCompletedService = service.name;
        } else if (status === "NO_SHOW") {
          existingCustomer.noShows += 1;
        } else if (status === "CANCELLED") {
          existingCustomer.cancellations += 1;
        }
        if (status === "CONFIRMED" || status === "PENDING_PAYMENT") {
          existingCustomer.hasFuture = true;
        }
      }
    }
  }

  // Guaranteed high-risk demo booking -------------------------------------
  // A customer with a poor history books an evening slot. This keeps the
  // dashboard's High badge and extra-reminder flow visible on every seed.
  const riskyCustomer = customers.find((customer) => !customer.optOut);
  if (riskyCustomer) {
    const highlightCandidates =
      def.slug === "demo-salon"
        ? [
            { staffKey: "aisha", serviceKey: "haircut" },
            { staffKey: "rohan", serviceKey: "beard" },
            { staffKey: "priya", serviceKey: "facial" },
          ]
        : [
            { staffKey: "meera", serviceKey: "physio" },
            { staffKey: "kavya", serviceKey: "skin" },
            { staffKey: "arjun", serviceKey: "consult" },
          ];

    let highlightSlot: {
      dayKey: string;
      staffRow: { id: string; def: StaffDef; hours: Hours[] };
      serviceRow: { id: string; def: ServiceDef };
      startMinute: number;
    } | null = null;

    for (const dayOffset of [3, 4, 5, 6, 7, 8]) {
      if (highlightSlot) break;
      const dayKey = addDaysToKey(today, dayOffset);
      if (holidayKeys.has(dayKey)) continue;

      for (const candidate of highlightCandidates) {
        if (staffHolidayKeys.get(candidate.staffKey)?.has(dayKey)) continue;
        const staffRow = staff.get(candidate.staffKey)!;
        const serviceRow = services.get(candidate.serviceKey)!;
        const hours = staffRow.hours.find((row) => row.dayOfWeek === weekdayOfKey(dayKey));
        if (!hours) continue;

        const dayStart = startOfDayUtc(dayKey, TZ);
        const dayEnd = endOfDayUtc(dayKey, TZ);
        const existing = await prisma.booking.findMany({
          where: {
            staffId: staffRow.id,
            status: { in: ["PENDING_PAYMENT", "CONFIRMED", "COMPLETED"] },
            blockStart: { gte: dayStart },
            blockEnd: { lte: dayEnd },
          },
          select: { blockStart: true, blockEnd: true },
        });

        const earliest = Math.max(hours.startMinute, 18 * 60);
        const latest = hours.endMinute - serviceRow.def.durationMin - serviceRow.def.bufferAfterMin;
        for (let candidateMinute = latest; candidateMinute >= earliest; candidateMinute -= 15) {
          const start = localDateTimeToUtc(dayKey, candidateMinute, TZ);
          const blockStart = addMinutes(start, -serviceRow.def.bufferBeforeMin);
          const blockEnd = addMinutes(start, serviceRow.def.durationMin + serviceRow.def.bufferAfterMin);
          const overlaps = existing.some(
            (entry) => blockStart < entry.blockEnd && blockEnd > entry.blockStart,
          );
          if (!overlaps) {
            highlightSlot = { dayKey, staffRow, serviceRow, startMinute: candidateMinute };
            break;
          }
        }
        if (highlightSlot) break;
      }
    }

    if (highlightSlot) {
      const { dayKey: highlightDay, staffRow, serviceRow, startMinute } = highlightSlot;
        // Make the customer's displayed history consistent with the score.
        const past = await prisma.booking.findMany({
          where: {
            tenantId: tenant.id,
            customerId: riskyCustomer.id,
            status: { in: ["COMPLETED", "NO_SHOW"] },
            endAt: { lt: now },
          },
          orderBy: { startAt: "desc" },
          take: 3,
          select: { id: true },
        });
        if (past.length > 0) {
          await prisma.booking.updateMany({
            where: { id: { in: past.map((entry) => entry.id) } },
            data: { status: "NO_SHOW", paymentStatus: "DEPOSIT_PAID" },
          });
        }

        riskyCustomer.noShows = Math.max(riskyCustomer.noShows, 3);
        riskyCustomer.completed = 0;
        riskyCustomer.cancellations = Math.max(riskyCustomer.cancellations, 2);

        const startAt = localDateTimeToUtc(highlightDay, startMinute, TZ);
        const endAt = addMinutes(startAt, serviceRow.def.durationMin);
        const blockStart = addMinutes(startAt, -serviceRow.def.bufferBeforeMin);
        const blockEnd = addMinutes(startAt, serviceRow.def.durationMin + serviceRow.def.bufferAfterMin);
        const createdAt = new Date(now.getTime() - 20 * MINUTE_MS);
        const preliminary = scoreBookingRisk({
          priorNoShows: riskyCustomer.noShows,
          priorCompleted: riskyCustomer.completed,
          priorCancellations: riskyCustomer.cancellations,
          leadTimeHours: minutesBetween(createdAt, startAt) / 60,
          dayOfWeek: weekdayOfKey(highlightDay),
          startHour: Math.floor(startMinute / 60),
          isFirstTime: false,
        });
        const riskLevel = preliminary.level;
        const baseDepositPercent = serviceRow.def.depositPercent ?? def.depositPercent;
        const depositPercent =
          riskLevel === "HIGH"
            ? Math.max(baseDepositPercent, HIGH_RISK_MIN_DEPOSIT_PERCENT)
            : baseDepositPercent;
        const depositInr = Math.round((serviceRow.def.priceInr * depositPercent) / 100);
        const publicToken = randomUUID().replace(/-/g, "");

        const highlight = await prisma.booking.create({
          data: {
            publicToken,
            tenantId: tenant.id,
            customerId: riskyCustomer.id,
            serviceId: serviceRow.id,
            staffId: staffRow.id,
            startAt,
            endAt,
            blockStart,
            blockEnd,
            status: "CONFIRMED",
            amountInr: serviceRow.def.priceInr,
            depositInr,
            paymentStatus: "DEPOSIT_PAID",
            riskScore: preliminary.score,
            riskLevel,
            source: "WHATSAPP",
            notes: "Booked on WhatsApp for an evening slot. Previous no-shows on record.",
            createdAt,
          },
        });
        bookingCount += 1;
        revenue += depositInr;
        if (riskLevel === "HIGH") highRiskCount += 1;

        payments.push({
          tenantId: tenant.id,
          bookingId: highlight.id,
          provider: "RAZORPAY",
          providerOrderId: `order_seed_${publicToken.slice(0, 14)}`,
          providerPaymentId: `pay_seed_${publicToken.slice(14, 28)}`,
          amountInr: depositInr,
          status: "CAPTURED",
          rawPayload: { seeded: true, kind: "DEPOSIT_PAID", highlight: true },
          createdAt: new Date(createdAt.getTime() + 2 * MINUTE_MS),
          updatedAt: new Date(createdAt.getTime() + 2 * MINUTE_MS),
        });

        addMessage(
          riskyCustomer,
          highlight.id,
          "CONFIRMATION",
          bookingBody("CONFIRMATION", def.name, def.address, riskyCustomer.name, serviceRow.def.name, startAt, serviceRow.def.priceInr),
          new Date(createdAt.getTime() + MINUTE_MS),
          { forceStatus: "MOCKED", sentAt: new Date(createdAt.getTime() + MINUTE_MS) },
        );
        addMessage(
          riskyCustomer,
          highlight.id,
          "REMINDER_24H",
          bookingBody("REMINDER_24H", def.name, def.address, riskyCustomer.name, serviceRow.def.name, startAt, serviceRow.def.priceInr),
          new Date(startAt.getTime() - 24 * 60 * MINUTE_MS),
        );
        addMessage(
          riskyCustomer,
          highlight.id,
          "REMINDER_2H",
          bookingBody("REMINDER_2H", def.name, def.address, riskyCustomer.name, serviceRow.def.name, startAt, serviceRow.def.priceInr),
          new Date(startAt.getTime() - 2 * 60 * MINUTE_MS),
        );
        addMessage(
          riskyCustomer,
          highlight.id,
          "REMINDER_EXTRA",
          bookingBody("REMINDER_EXTRA", def.name, def.address, riskyCustomer.name, serviceRow.def.name, startAt, serviceRow.def.priceInr),
          new Date(startAt.getTime() - 6 * 60 * MINUTE_MS),
        );
        addMessage(
          riskyCustomer,
          highlight.id,
          "REVIEW_REQUEST",
          bookingBody("REVIEW_REQUEST", def.name, def.address, riskyCustomer.name, serviceRow.def.name, startAt, serviceRow.def.priceInr),
          new Date(endAt.getTime() + 3 * 60 * MINUTE_MS),
        );
    }
  }

  // Win-back queue for lapsed customers without an upcoming appointment.
  const lapsed = customers
    .filter((customer) => !customer.optOut && customer.completed > 0 && !customer.hasFuture)
    .slice(-3);
  for (const customer of lapsed) {
    messages.push({
      tenantId: tenant.id,
      customerId: customer.id,
      bookingId: null,
      kind: "WINBACK",
      direction: "OUTBOUND",
      status: "QUEUED",
      templateName: TEMPLATE_NAME.WINBACK,
      body: `We miss you at ${def.name}, ${firstName(customer.name)}. It's been a while since your last ${customer.lastCompletedService ?? "visit"}. Book again this month: ${APP_URL}/b/${def.slug}`,
      scheduledAt: now,
      sentAt: null,
      error: null,
      createdAt: now,
    });
  }

  // A couple of inbound messages so the log shows both directions.
  for (const customer of customers.slice(0, 2)) {
    messages.push({
      tenantId: tenant.id,
      customerId: customer.id,
      bookingId: null,
      kind: "MANUAL",
      direction: "INBOUND",
      status: "MOCKED",
      templateName: null,
      body:
        pick(rng, [
          "Hi, can I move my appointment to Saturday?",
          "Do you have anything earlier in the evening?",
          "I'll be 10 minutes late, is that okay?",
        ]),
      scheduledAt: new Date(now.getTime() - (2 + rng() * 20) * 60 * MINUTE_MS),
      sentAt: null,
      error: null,
      createdAt: new Date(now.getTime() - (2 + rng() * 20) * 60 * MINUTE_MS),
    });
  }

  if (messages.length > 0) {
    const chunkSize = 500;
    for (let index = 0; index < messages.length; index += chunkSize) {
      await prisma.message.createMany({
        data: messages.slice(index, index + chunkSize),
      });
    }
  }
  if (payments.length > 0) {
    await prisma.payment.createMany({ data: payments });
  }

  const queued = messages.filter((message) => message.status === "QUEUED").length;
  console.log(
    `  ${def.name.padEnd(16)} ${String(bookingCount).padStart(4)} bookings · ${String(customers.length).padStart(2)} customers · ${String(messages.length).padStart(4)} messages (${queued} queued) · ${String(highRiskCount).padStart(3)} high-risk · ${inr(revenue)} revenue`,
  );

  return { bookings: bookingCount, revenue, highRisk: highRiskCount };
}

async function main() {
  if (process.env.SITE_MODE?.trim().toLowerCase() === "client" && process.env.ALLOW_DEMO_SEED !== "true") {
    console.error("Refusing to seed demo tenants when SITE_MODE=client. Create the client tenant with `pnpm tenant:create`.");
    process.exitCode = 1;
    return;
  }
  const started = Date.now();
  console.log("Seeding SlotWise demo data...");
  const now = new Date();
  const today = todayKey(TZ);
  const passwordHash = await hash("demo1234", 10);

  await resetDemoTenants();

  console.log("  Demo logins (password: demo1234)");
  console.log("    owner@demo-salon.test   → /b/demo-salon");
  console.log("    owner@demo-clinic.test  → /b/demo-clinic");

  const salon = await seedTenant(SALON, passwordHash, today, now);
  const clinic = await seedTenant(CLINIC, passwordHash, today, now);

  console.log(
    `Done in ${((Date.now() - started) / 1000).toFixed(1)}s · ${salon.bookings + clinic.bookings} bookings · ${inr(salon.revenue + clinic.revenue)} captured revenue`,
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
