import type { Tenant } from "@prisma/client";
import { addDaysToKey, dateLabel, minutesOfDay, timeLabel, timeLabel24, todayKey, weekdayOfKey } from "@/lib/time";
import { formatInr } from "@/lib/utils";
import {
  cancelBookingTool,
  checkAvailabilityTool,
  createBookingTool,
  getTenantFacts,
  nextAvailableDatesTool,
  rescheduleBookingTool,
  upcomingBookingsTool,
  type TenantFacts,
} from "@/lib/ai/tools";
import type { AssistantLanguage, AssistantSessionState } from "@/lib/ai/types";

export type MockTurnInput = {
  tenant: Tenant;
  channel: "WEB" | "WHATSAPP";
  message: string;
  state: AssistantSessionState;
  handedOff: boolean;
  phone?: string;
  customerName?: string;
  now?: Date;
};

export type MockTurnResult = {
  reply: string;
  state: AssistantSessionState;
  handedOff: boolean;
  language: AssistantLanguage;
  quickReplies?: string[];
  bookingToken?: string;
  paymentRequired?: boolean;
  depositInr?: number;
};

type Ctx = {
  tenant: Tenant;
  facts: TenantFacts;
  state: AssistantSessionState;
  language: AssistantLanguage;
  text: string;
  lower: string;
  now: Date;
  channel: "WEB" | "WHATSAPP";
};

type OfferedSlot = { startAt: string; staffId: string; label: string };

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  sun: 0,
  ravivar: 0,
  itwar: 0,
  itvaar: 0,
  monday: 1,
  mon: 1,
  somvar: 1,
  somwar: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  mangalvar: 2,
  mangalwar: 2,
  wednesday: 3,
  wed: 3,
  budhvar: 3,
  budhwar: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  guruvar: 4,
  guruwar: 4,
  friday: 5,
  fri: 5,
  shukravar: 5,
  shukrawar: 5,
  saturday: 6,
  sat: 6,
  shanivar: 6,
  shaniwar: 6,
};

const SERVICE_SYNONYMS: Record<string, string[]> = {
  haircut: ["haircut", "hair cut", "katna", "katwana", "baal katna"],
  hair: ["hair", "baal"],
  colour: ["colour", "color", "dye", "rang", "highlights"],
  color: ["colour", "color", "dye", "rang"],
  facial: ["facial", "cleanup", "clean up", "glow"],
  bridal: ["bridal", "makeup", "make up", "shaadi", "wedding"],
  makeup: ["makeup", "make up", "bridal"],
  beard: ["beard", "shave", "shaving", "dadhi", "dadhi"],
  blow: ["blow dry", "blowdry", "blow", "styling", "style"],
  checkup: ["checkup", "check up", "dental", "tooth", "teeth", "dant", "doctor"],
  teeth: ["teeth", "tooth", "dant"],
  cleaning: ["cleaning", "scaling", "safai"],
  root: ["root canal", "rct", "root"],
  canal: ["canal", "root canal"],
  skin: ["skin", "derma", "dermatology", "acne", "pimple"],
  peel: ["peel", "chemical peel"],
};

const HINGLISH_MARKERS = [
  "hai",
  "hain",
  "kya",
  "kaise",
  "kitna",
  "kitne",
  "karo",
  "karna",
  "karna",
  "chahiye",
  "kal",
  "aaj",
  "baje",
  "subah",
  "shaam",
  "sham",
  "nahi",
  "haan",
  "mil",
  "jayega",
  "sakta",
  "mujhe",
  "mera",
  "naam",
  "paisa",
  "paise",
  "kaun",
  "kab",
  "kahan",
  "theek",
  "thik",
  "accha",
  "acha",
  "bata",
  "batao",
  "dijiye",
  "kijiye",
  "gaya",
  "karwana",
  "karva",
  "band",
  "khula",
  "khuli",
  "dukan",
  "wala",
  "wali",
  "kar",
  "lena",
  "dena",
];

const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "is",
  "are",
  "do",
  "you",
  "i",
  "my",
  "me",
  "we",
  "at",
  "for",
  "to",
  "of",
  "and",
  "or",
  "can",
  "what",
  "how",
  "please",
  "hai",
  "hain",
  "kya",
  "ka",
  "ki",
  "ke",
  "mera",
  "mujhe",
  "kar",
  "karna",
  "hoon",
  "hu",
]);

const HANDOFF_RE = /\b(human|agent|real person|someone|manager|team|insaan|aadmi|kisi se|baat karni|call me|phone call)\b/;
const RESET_RE = /^(menu|start over|restart|reset|shuru|phir se|new chat)\b/;
const ABORT_RE = /^(cancel|never mind|nevermind|stop|chhod do|chodo|rehne do|nahi chahiye|no thanks)\b/;
const CANCEL_RE = /\b(cancel|cancellation|cancelled|canceled|radd|band karna|appointment cancel)\b/;
const RESCHEDULE_RE = /\b(reschedule|rescheduling|change (the )?(time|slot|appointment)|badal|badalna|shift|move my appointment)\b/;
const PRICE_RE = /\b(price|prices|rate|rates|cost|charge|charges|fee|fees|kitna|kitne|paisa|paise|rupee|rupees)\b/;
const ADDRESS_RE = /\b(address|location|where|kahan|kaha|directions|map|reach)\b/;
const HOURS_RE = /\b(hours|timing|timings|open|close|closed|opening|khula|khuli|kab tak|kab khulta)\b/;
const POLICY_RE = /\b(refund|cancellation policy|cancel policy|deposit|advance|policy)\b/;
const BOOK_RE = /\b(book|booking|appointment|slot|slots|available|availability|free|khaali|khali|mil jayega|miljayega|chahiye|lena|karwana|karva)\b/;
const PAY_RE = /\b(pay|payment|deposit|link|upi)\b/;
const GREETING_RE = /^(hi|hii|hello|hey|namaste|namaskar|hola|good (morning|afternoon|evening))\b/;
const THANKS_RE = /\b(thanks|thank you|shukriya|dhanyavad|dhanyawad)\b/;

export function detectLanguage(text: string, fallback: AssistantLanguage = "en"): AssistantLanguage {
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const markers = words.filter((word) => HINGLISH_MARKERS.includes(word));
  if (markers.length >= 1) return "hinglish";
  return fallback;
}

function t(lang: AssistantLanguage, en: string, hi: string, hinglish: string) {
  if (lang === "hi") return hi;
  if (lang === "hinglish") return hinglish;
  return en;
}

export function parseDateKeyFromText(text: string, timeZone: string, now = new Date()): string | null {
  const lower = text.toLowerCase();
  const today = todayKey(timeZone);

  if (/\b(day after tomorrow|parso|parson)\b/.test(lower)) return addDaysToKey(today, 2);
  if (/\b(next week|agle hafte)\b/.test(lower)) return addDaysToKey(today, 7);
  if (/\b(today|aaj|aj)\b/.test(lower)) return today;
  if (/\b(tomorrow|kal|agle din|next day)\b/.test(lower)) return addDaysToKey(today, 1);

  const iso = lower.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const key = `${iso[1]}-${iso[2]}-${iso[3]}`;
    return key >= today ? key : null;
  }

  const numeric = lower.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
  if (numeric) {
    const day = Number(numeric[1]);
    const month = Number(numeric[2]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      const year = numeric[3]
        ? Number(numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3])
        : Number(today.slice(0, 4));
      let key = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (key < today) key = `${year + 1}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      return key;
    }
  }

  const dayMonth = lower.match(/\b(\d{1,2})\s*(?:st|nd|rd|th)?\s+([a-z]{3,9})\b/);
  const monthDay = lower.match(/\b([a-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  const pair = dayMonth
    ? { day: Number(dayMonth[1]), month: MONTHS[dayMonth[2]] }
    : monthDay
      ? { day: Number(monthDay[2]), month: MONTHS[monthDay[1]] }
      : null;
  if (pair && pair.month) {
    const year = Number(today.slice(0, 4));
    let key = `${year}-${String(pair.month).padStart(2, "0")}-${String(pair.day).padStart(2, "0")}`;
    if (key < today) key = `${year + 1}-${String(pair.month).padStart(2, "0")}-${String(pair.day).padStart(2, "0")}`;
    return key;
  }

  const words = lower.split(/[^a-z]+/).filter(Boolean);
  const weekday = words.find((word) => WEEKDAYS[word] !== undefined);
  if (weekday !== undefined) {
    const target = WEEKDAYS[weekday];
    const current = weekdayOfKey(today);
    let offset = (target - current + 7) % 7;
    if (offset === 0 && /\bnext\b/.test(lower)) offset = 7;
    return addDaysToKey(today, offset);
  }

  const bare = lower.trim().match(/^(\d{1,2})$/);
  if (bare) {
    const day = Number(bare[1]);
    if (day >= 1 && day <= 31) {
      let year = Number(today.slice(0, 4));
      let month = Number(today.slice(5, 7));
      const keyFor = () => `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (keyFor() < today) {
        month += 1;
        if (month > 12) {
          month = 1;
          year += 1;
        }
      }
      return keyFor();
    }
  }

  return null;
}

export function parseMinutesFromText(text: string): number | null {
  const lower = text.toLowerCase();
  const pmHint = /\b(shaam|sham|evening|dopahar|afternoon|raat|night|pm)\b/.test(lower);
  const amHint = /\b(subah|morning|am)\b/.test(lower);
  let meridiem: "am" | "pm" | null = pmHint ? "pm" : amHint ? "am" : null;
  let hour: number | null = null;
  let minute = 0;

  const hm = lower.match(/(\d{1,2})\s*[:.]\s*(\d{2})\s*(am|pm)?/);
  if (hm) {
    hour = Number(hm[1]);
    minute = Number(hm[2]);
    if (hm[3]) meridiem = hm[3] as "am" | "pm";
  } else {
    const hMeridiem = lower.match(/(\d{1,2})\s*(am|pm)\b/);
    if (hMeridiem) {
      hour = Number(hMeridiem[1]);
      meridiem = hMeridiem[2] as "am" | "pm";
    } else {
      const baje = lower.match(/(\d{1,2})\s*(?:baje|bajey|o'?clock)/);
      if (baje) hour = Number(baje[1]);
      else {
        const bare = lower.trim().match(/^(\d{1,2})$/);
        if (bare) hour = Number(bare[1]);
      }
    }
  }

  if (hour === null || hour > 23 || minute > 59) return null;

  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  if (!meridiem && hour >= 1 && hour <= 7) hour += 12;

  return hour * 60 + minute;
}

export type TimeOfDay = "morning" | "afternoon" | "evening";

/**
 * Detect a coarse time-of-day preference in English, Hindi or Hinglish.
 * A specific hour ("4 pm") is handled by parseMinutesFromText; this only
 * narrows the offered slots when the customer says "kal shaam" or "morning".
 */
export function parseTimeOfDay(text: string): TimeOfDay | null {
  const lower = text.toLowerCase();
  if (/\b(subah|savere|morning)\b/.test(lower)) return "morning";
  if (/\b(dopahar|afternoon)\b/.test(lower)) return "afternoon";
  if (/\b(shaam|sham|evening|raat|night)\b/.test(lower)) return "evening";
  return null;
}

/** Keep slots inside the requested window, falling back to all slots if it is full. */
function filterByTimeOfDay<T extends { startAt: string }>(
  slots: T[],
  preferred: TimeOfDay | null,
  timeZone: string,
): T[] {
  if (!preferred) return slots;
  const filtered = slots.filter((slot) => {
    const hour = Number(timeLabel24(new Date(slot.startAt), timeZone).slice(0, 2));
    if (preferred === "morning") return hour < 12;
    if (preferred === "afternoon") return hour >= 12 && hour < 17;
    return hour >= 17;
  });
  return filtered.length > 0 ? filtered : slots;
}

function extractPhone(text: string): string | null {
  const digits = text.replace(/[^\d]/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91") && /^[6-9]/.test(digits.slice(2))) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith("0") && /^[6-9]/.test(digits.slice(1))) return `+91${digits.slice(1)}`;
  if (digits.length > 12) {
    const last10 = digits.slice(-10);
    if (/^[6-9]/.test(last10)) return `+91${last10}`;
  }
  return null;
}

function cleanName(text: string): string | null {
  let value = text
    .replace(/^(my name is|mera naam|mera name|naam hai|i am|this is|main)\s+/i, "")
    .replace(/\s*(hai|hoon|hu)$/i, "")
    .trim();
  value = value.replace(/[^\p{L}\s.'-]/gu, " ").replace(/\s+/g, " ").trim();
  if (value.length < 2 || value.length > 60) return null;
  if (STOPWORDS.has(value.toLowerCase())) return null;
  return value
    .split(" ")
    .slice(0, 4)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function matchService(text: string, facts: TenantFacts) {
  const lower = text.toLowerCase();
  let best: { service: TenantFacts["services"][number]; score: number } | null = null;

  for (const service of facts.services) {
    const name = service.name.toLowerCase();
    let score = 0;
    if (lower.includes(name)) score += 6;
    const tokens = name.split(/[^a-z0-9]+/).filter((token) => token.length > 2 && !STOPWORDS.has(token));
    for (const token of tokens) {
      if (new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(lower)) score += 2;
      const synonyms = SERVICE_SYNONYMS[token] ?? [];
      for (const synonym of synonyms) {
        if (lower.includes(synonym)) score += 2;
      }
    }
    if (score > 0 && (!best || score > best.score)) best = { service, score };
  }

  return best?.service ?? null;
}

function matchStaff(text: string, facts: TenantFacts) {
  const lower = text.toLowerCase();
  if (/\b(any|anyone|any staff|koi bhi|jo bhi|no preference)\b/.test(lower)) return null;
  for (const member of facts.staff) {
    const parts = member.name.toLowerCase().split(/\s+/).filter((part) => part.length > 2);
    if (parts.some((part) => lower.includes(part))) return member;
  }
  return null;
}

function pickOfferedSlot(text: string, state: AssistantSessionState, tenant: Tenant): OfferedSlot | null {
  const offered = state.offered ?? [];
  if (offered.length === 0) return null;
  const lower = text.trim().toLowerCase();

  if (/^(first|pehla|pehli|1st)\b/.test(lower)) return offered[0] ?? null;
  if (/^(second|dusra|dusri|2nd)\b/.test(lower)) return offered[1] ?? null;
  if (/^(third|teesra|3rd)\b/.test(lower)) return offered[2] ?? null;
  if (/^(last|aakhri)\b/.test(lower)) return offered[offered.length - 1] ?? null;

  const minutes = parseMinutesFromText(lower);
  if (minutes === null) return null;

  let best: { slot: OfferedSlot; diff: number } | null = null;
  for (const slot of offered) {
    const slotMinutes = minutesOfDay(new Date(slot.startAt), tenant.timezone);
    const diff = Math.abs(slotMinutes - minutes);
    if (!best || diff < best.diff) best = { slot, diff };
  }
  return best && best.diff <= 30 ? best.slot : null;
}

function pickIndex(text: string, count: number): number | null {
  const lower = text.trim().toLowerCase();
  if (/^(first|pehla|pehli|1st)$/.test(lower)) return 0;
  if (/^(second|dusra|dusri|2nd)$/.test(lower)) return 1;
  if (/^(third|teesra|3rd)$/.test(lower)) return 2;
  const match = lower.match(/^(?:option\s*)?(\d{1,2})$/);
  if (match) {
    const index = Number(match[1]) - 1;
    if (index >= 0 && index < count) return index;
  }
  return null;
}

function shortDate(key: string) {
  return dateLabel(new Date(`${key}T12:00:00.000Z`), "UTC", "d MMM");
}

function slotDateTime(startAt: string, tenant: Tenant) {
  return `${dateLabel(new Date(startAt), tenant.timezone)} at ${timeLabel(new Date(startAt), tenant.timezone)}`;
}

function appUrl() {
  return process.env.APP_URL ?? process.env.NEXTAUTH_URL ?? "http://localhost:3100";
}

function greetingReply(facts: TenantFacts, lang: AssistantLanguage) {
  return t(
    lang,
    `Hi! I'm the ${facts.name} assistant. I can check live slots, book, reschedule, or cancel — and answer questions about prices and timings. What would you like?`,
    `नमस्ते! मैं ${facts.name} का असिस्टेंट हूँ। मैं लाइव स्लॉट देख सकता हूँ, बुकिंग, रीशेड्यूल या कैंसिल कर सकता हूँ। क्या करना है?`,
    `Namaste! Main ${facts.name} ka assistant hoon. Live slots dekh sakta hoon, booking, reschedule ya cancel. Kya karna hai?`,
  );
}

function servicesReply(facts: TenantFacts, lang: AssistantLanguage) {
  const lines = facts.services
    .map((service, index) => `${index + 1}. ${service.name} — ${formatInr(service.priceInr)} · ${service.durationMin} min`)
    .join("\n");
  return `${t(lang, "Our services:", "हमारी सेवाएँ:", "Hamari services:")}\n${lines}\n\n${t(
    lang,
    "Reply with a service name to see live slots.",
    "लाइव स्लॉट देखने के लिए सेवा का नाम लिखें।",
    "Live slots ke liye service ka naam likhein.",
  )}`;
}

function priceReply(facts: TenantFacts, service: TenantFacts["services"][number] | null, lang: AssistantLanguage) {
  if (!service) return servicesReply(facts, lang);
  const deposit = Math.round((service.priceInr * service.depositPercent) / 100);
  const depositLineText =
    service.depositPercent > 0
      ? t(
          lang,
          `A ${service.depositPercent}% deposit (${formatInr(deposit)}) is due to lock the slot.`,
          `${service.depositPercent}% डिपॉज़िट (${formatInr(deposit)}) स्लॉट पक्का करने के लिए देना होगा।`,
          `${service.depositPercent}% deposit (${formatInr(deposit)}) slot lock karne ke liye dena hoga.`,
        )
      : t(lang, "No deposit is needed for this service.", "इस सेवा के लिए डिपॉज़िट नहीं है।", "Is service ke liye deposit nahi hai.");
  return `${service.name}: ${formatInr(service.priceInr)} · ${service.durationMin} min.\n${depositLineText}`;
}

function askDateReply(lang: AssistantLanguage) {
  return t(
    lang,
    "Which day works for you? Say today, tomorrow, or a date like 18 Dec.",
    "कौन सा दिन ठीक रहेगा? आज, कल, या 18 Dec जैसी तारीख बताएं।",
    "Kaunsa din theek hai? Today, tomorrow, ya 18 Dec jaisi date batao.",
  );
}

function askNameReply(lang: AssistantLanguage) {
  return t(
    lang,
    "What name should I put on the booking?",
    "बुकिंग किस नाम से करूँ?",
    "Booking kis naam se karun?",
  );
}

function askPhoneReply(lang: AssistantLanguage) {
  return t(
    lang,
    "Share your 10-digit mobile number for the confirmation and reminders.",
    "कन्फर्मेशन और रिमाइंडर के लिए अपना 10 अंकों का मोबाइल नंबर दें।",
    "Confirmation aur reminders ke liye apna 10-digit mobile number share karein.",
  );
}

function handoffReply(facts: TenantFacts, lang: AssistantLanguage) {
  return t(
    lang,
    `I'm connecting you with the ${facts.name} team on ${facts.phone}. Someone will reply here shortly. You can also book instantly at ${appUrl()}/b/${facts.slug ?? ""}.`,
    `मैं आपको ${facts.name} टीम से जोड़ रहा हूँ (${facts.phone})। कुछ ही देर में जवाब आएगा।`,
    `Main aapko ${facts.name} team se connect kar raha hoon (${facts.phone}). Thodi der mein reply aayega.`,
  );
}

function policyReply(facts: TenantFacts, lang: AssistantLanguage) {
  return t(
    lang,
    `Cancellation: free up to ${facts.cancellationWindowHours} hours before your appointment. ${facts.refundPolicy}`,
    `कैंसिलेशन: अपॉइंटमेंट से ${facts.cancellationWindowHours} घंटे पहले तक मुफ़्त। ${facts.refundPolicy}`,
    `Cancellation: appointment se ${facts.cancellationWindowHours} ghante pehle tak free. ${facts.refundPolicy}`,
  );
}

function hoursReply(facts: TenantFacts, lang: AssistantLanguage) {
  return `${t(lang, "Opening hours:", "समय:", "Timings:")}\n${facts.hoursSummary}`;
}

function addressReply(facts: TenantFacts, lang: AssistantLanguage) {
  return t(
    lang,
    `${facts.name}${facts.address ? `, ${facts.address}` : ""}. Phone: ${facts.phone}.`,
    `${facts.name}${facts.address ? `, ${facts.address}` : ""}. फ़ोन: ${facts.phone}.`,
    `${facts.name}${facts.address ? `, ${facts.address}` : ""}. Phone: ${facts.phone}.`,
  );
}

function faqReply(facts: TenantFacts, text: string): string | null {
  const words = text.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 2 && !STOPWORDS.has(word));
  if (words.length === 0) return null;
  let best: { answer: string; score: number } | null = null;
  for (const faq of facts.faqs) {
    const question = faq.question.toLowerCase();
    const score = words.filter((word) => question.includes(word)).length;
    if (score >= 2 && (!best || score > best.score)) best = { answer: faq.answer, score };
  }
  return best?.answer ?? null;
}

function depositLine(service: TenantFacts["services"][number], lang: AssistantLanguage) {
  const amount = Math.round((service.priceInr * service.depositPercent) / 100);
  if (service.depositPercent <= 0) {
    return t(lang, "No deposit required.", "कोई डिपॉज़िट नहीं।", "Deposit nahi chahiye.");
  }
  return t(
    lang,
    `Deposit: ${formatInr(amount)} (${service.depositPercent}%).`,
    `डिपॉज़िट: ${formatInr(amount)} (${service.depositPercent}%).`,
    `Deposit: ${formatInr(amount)} (${service.depositPercent}%).`,
  );
}

function summaryFor(ctx: Ctx, startAt: string) {
  const service = ctx.facts.services.find((item) => item.id === ctx.state.serviceId);
  const staff = ctx.facts.staff.find((item) => item.id === ctx.state.staffId);
  const name = ctx.state.name ?? "";
  return [
    `${service?.name ?? "Appointment"}${staff ? ` with ${staff.name}` : ""}`,
    slotDateTime(startAt, ctx.tenant),
    service ? `${formatInr(service.priceInr)} · ${depositLine(service, ctx.language)}` : "",
    ctx.state.phone ? `${name} · ${ctx.state.phone}` : name,
  ]
    .filter(Boolean)
    .join("\n");
}

async function offerAvailability(
  ctx: Ctx,
  options: { serviceId: string; dateKey: string; staffId?: string; intro?: string; preferredTime?: TimeOfDay | null },
): Promise<MockTurnResult> {
  const service = ctx.facts.services.find((item) => item.id === options.serviceId);
  if (!service) {
    ctx.state.stage = "choose_service";
    return finishWith(ctx, servicesReply(ctx.facts, ctx.language), ctx.facts.services.slice(0, 3).map((item) => item.name));
  }

  const slots = await checkAvailabilityTool({
    tenant: ctx.tenant,
    serviceId: options.serviceId,
    dateKey: options.dateKey,
    staffId: options.staffId,
    now: ctx.now,
  });

  if (slots.length === 0) {
    const next = await nextAvailableDatesTool({
      tenant: ctx.tenant,
      serviceId: options.serviceId,
      fromKey: options.dateKey,
      days: 6,
      staffId: options.staffId,
      now: ctx.now,
    });
    ctx.state.stage = "choose_date";
    ctx.state.serviceId = options.serviceId;
    ctx.state.staffId = options.staffId;
    ctx.state.dateKey = options.dateKey;
    ctx.state.offered = [];
    const nextLabel = next.length
      ? `${t(ctx.language, "Next open dates:", "अगली उपलब्ध तारीखें:", "Agli available dates:")} ${next
          .slice(0, 3)
          .map((item) => shortDate(item.dateKey))
          .join(", ")}.`
      : t(ctx.language, "I couldn't find open slots in the next week.", "अगले हफ्ते कोई स्लॉट नहीं मिला।", "Agle hafte koi slot nahi mila.");
    return finishWith(
      ctx,
      `${t(
        ctx.language,
        `No open slots for ${service.name} on ${dateLabel(new Date(`${options.dateKey}T12:00:00.000Z`), "UTC", "EEE, d MMM")}.`,
        `${service.name} के लिए उस दिन कोई स्लॉट नहीं है।`,
        `${service.name} ke liye us din koi slot nahi hai.`,
      )}\n${nextLabel}`,
      next.slice(0, 3).map((item) => shortDate(item.dateKey)),
    );
  }

  const offered = filterByTimeOfDay(slots, options.preferredTime ?? null, ctx.tenant.timezone).slice(0, 6);
  ctx.state.stage = "choose_time";
  ctx.state.serviceId = options.serviceId;
  ctx.state.dateKey = options.dateKey;
  ctx.state.staffId = options.staffId;
  ctx.state.offered = offered;
  ctx.state.pendingStartAt = undefined;

  const list = offered
    .slice(0, 6)
    .map((slot, index) => `${index + 1}. ${slot.label}`)
    .join("\n");
  const intro =
    options.intro ??
    t(
      ctx.language,
      `Open times for ${service.name} on ${dateLabel(new Date(`${options.dateKey}T12:00:00.000Z`), "UTC", "EEE, d MMM")}:`,
      `${service.name} के लिए उपलब्ध समय:`,
      `${service.name} ke liye available times:`,
    );
  const chips = offered.slice(0, 4).map((slot) => timeLabel(new Date(slot.startAt), ctx.tenant.timezone));
  return finishWith(
    ctx,
    `${intro}\n${list}\n\n${t(ctx.language, "Which time works? You can also say another day.", "कौन सा समय ठीक है? दूसरा दिन भी बता सकते हैं।", "Kaunsa time theek hai? Doosra din bhi bata sakte ho.")}`,
    chips,
  );
}

function finishWith(ctx: Ctx, reply: string, quickReplies?: string[]): MockTurnResult {
  return {
    reply,
    state: ctx.state,
    handedOff: false,
    language: ctx.language,
    quickReplies,
  };
}

function resetBookingState(ctx: Ctx) {
  ctx.state.stage = "idle";
  ctx.state.serviceId = undefined;
  ctx.state.staffId = undefined;
  ctx.state.dateKey = undefined;
  ctx.state.offered = [];
  ctx.state.pendingStartAt = undefined;
  ctx.state.pendingBookings = [];
  ctx.state.cancelBookingId = undefined;
  ctx.state.rescheduleBookingId = undefined;
  ctx.state.phonePurpose = undefined;
}

async function beginCancel(ctx: Ctx): Promise<MockTurnResult> {
  if (!ctx.state.phone) {
    ctx.state.stage = "ask_phone";
    ctx.state.phonePurpose = "cancel";
    return finishWith(ctx, askPhoneReply(ctx.language));
  }

  const result = await upcomingBookingsTool(ctx.tenant, ctx.state.phone);
  if (result.bookings.length === 0) {
    resetBookingState(ctx);
    return finishWith(
      ctx,
      t(
        ctx.language,
        "I couldn't find any upcoming booking on that number. If you booked with a different number, share it here.",
        "उस नंबर पर कोई आने वाली बुकिंग नहीं मिली। अगर दूसरे नंबर से बुक किया था तो बताएं।",
        "Us number par koi upcoming booking nahi mili. Agar doosre number se book kiya tha toh batao.",
      ),
    );
  }

  ctx.state.pendingBookings = result.bookings.map((booking) => ({
    id: booking.id,
    label: booking.label,
    service: booking.service,
    serviceId: booking.serviceId,
    staffId: booking.staffId,
  }));

  if (result.bookings.length === 1) {
    const booking = result.bookings[0]!;
    ctx.state.cancelBookingId = booking.id;
    ctx.state.stage = "cancel_confirm";
    return finishWith(
      ctx,
      t(
        ctx.language,
        `Cancel your ${booking.service} on ${booking.label}? Reply YES to confirm.`,
        `क्या आप ${booking.label} की ${booking.service} बुकिंग कैंसिल करना चाहते हैं? हाँ लिखें।`,
        `Aapki ${booking.label} ki ${booking.service} booking cancel karni hai? YES likhein.`,
      ),
      [t(ctx.language, "Yes, cancel", "हाँ, कैंसिल करें", "Haan, cancel"), t(ctx.language, "Keep it", "रहने दें", "Rehne do")],
    );
  }

  ctx.state.stage = "cancel_pick";
  const list = result.bookings
    .map((booking, index) => `${index + 1}. ${booking.service} — ${booking.label}`)
    .join("\n");
  return finishWith(
    ctx,
    `${t(ctx.language, "Which booking should I cancel?", "कौन सी बुकिंग कैंसिल करूँ?", "Kaunsi booking cancel karun?")}\n${list}\n\n${t(
      ctx.language,
      "Reply with a number.",
      "नंबर लिखें।",
      "Number likhein.",
    )}`,
    result.bookings.slice(0, 3).map((_, index) => String(index + 1)),
  );
}

async function beginReschedule(ctx: Ctx): Promise<MockTurnResult> {
  if (!ctx.state.phone) {
    ctx.state.stage = "ask_phone";
    ctx.state.phonePurpose = "reschedule";
    return finishWith(ctx, askPhoneReply(ctx.language));
  }

  const result = await upcomingBookingsTool(ctx.tenant, ctx.state.phone);
  if (result.bookings.length === 0) {
    resetBookingState(ctx);
    return finishWith(
      ctx,
      t(
        ctx.language,
        "I couldn't find any upcoming booking on that number.",
        "उस नंबर पर कोई आने वाली बुकिंग नहीं मिली।",
        "Us number par koi upcoming booking nahi mili.",
      ),
    );
  }

  ctx.state.pendingBookings = result.bookings.map((booking) => ({
    id: booking.id,
    label: booking.label,
    service: booking.service,
    serviceId: booking.serviceId,
    staffId: booking.staffId,
  }));

  if (result.bookings.length === 1) {
    const booking = result.bookings[0]!;
    ctx.state.rescheduleBookingId = booking.id;
    ctx.state.stage = "reschedule_date";
    return finishWith(
      ctx,
      t(
        ctx.language,
        `Sure — moving your ${booking.service} on ${booking.label}. Which day should it move to?`,
        `ठीक है — ${booking.label} की ${booking.service} बुकिंग बदलते हैं। किस दिन करना है?`,
        `Theek hai — ${booking.label} ki ${booking.service} booking badalte hain. Kis din karna hai?`,
      ),
      [t(ctx.language, "Tomorrow", "कल", "Kal"), t(ctx.language, "Day after", "परसों", "Parso")],
    );
  }

  ctx.state.stage = "reschedule_pick";
  const list = result.bookings
    .map((booking, index) => `${index + 1}. ${booking.service} — ${booking.label}`)
    .join("\n");
  return finishWith(
    ctx,
    `${t(ctx.language, "Which booking should I move?", "कौन सी बुकिंग बदलनी है?", "Kaunsi booking move karni hai?")}\n${list}\n\n${t(
      ctx.language,
      "Reply with a number.",
      "नंबर लिखें।",
      "Number likhein.",
    )}`,
    result.bookings.slice(0, 3).map((_, index) => String(index + 1)),
  );
}

export async function runMockAssistant(input: MockTurnInput): Promise<MockTurnResult> {
  const now = input.now ?? new Date();
  const facts = await getTenantFacts(input.tenant);
  const language = detectLanguage(input.message, input.state.language ?? "en");
  const ctx: Ctx = {
    tenant: input.tenant,
    facts,
    state: { ...input.state, language, offered: input.state.offered ?? [] },
    language,
    text: input.message.trim(),
    lower: input.message.trim().toLowerCase(),
    now,
    channel: input.channel,
  };

  if (input.phone) ctx.state.phone = ctx.state.phone ?? input.phone;
  if (input.customerName && !ctx.state.name) ctx.state.name = input.customerName;

  if (input.handedOff) {
    if (RESET_RE.test(ctx.lower)) {
      resetBookingState(ctx);
      return finishWith(ctx, greetingReply(facts, language), [t(language, "Prices", "कीमतें", "Prices")]);
    }
    return {
      reply: t(
        language,
        "A team member has your chat and will reply here shortly. Type MENU to start again with the assistant.",
        "टीम आपकी चैट देख रही है और जल्द जवाब देगी। असिस्टेंट से फिर शुरू करने के लिए MENU लिखें।",
        "Team aapki chat dekh rahi hai, jaldi reply karegi. Assistant se phir start karne ke liye MENU likhein.",
      ),
      state: ctx.state,
      handedOff: true,
      language,
    };
  }

  if (RESET_RE.test(ctx.lower)) {
    resetBookingState(ctx);
    return finishWith(ctx, greetingReply(facts, language), [t(language, "Prices", "कीमतें", "Prices")]);
  }

  if (HANDOFF_RE.test(ctx.lower)) {
    ctx.state.stage = "idle";
    return {
      reply: handoffReply(facts, language),
      state: ctx.state,
      handedOff: true,
      language,
    };
  }

  const stage = ctx.state.stage ?? "idle";
  const inBookingFlow = ["choose_service", "choose_date", "choose_time", "ask_name", "ask_phone", "confirm"].includes(stage);
  if (inBookingFlow && ABORT_RE.test(ctx.lower)) {
    resetBookingState(ctx);
    return finishWith(
      ctx,
      t(
        language,
        "No problem — nothing was booked. Want to start again or see prices?",
        "कोई बात नहीं — कुछ बुक नहीं हुआ। फिर से शुरू करें या कीमतें देखें?",
        "Koi baat nahi — kuch book nahi hua. Phir se start karein ya prices dekhein?",
      ),
      [t(language, "Start again", "फिर से शुरू", "Start again"), t(language, "Prices", "कीमतें", "Prices")],
    );
  }

  switch (stage) {
    case "ask_name": {
      const name = cleanName(ctx.text);
      if (!name) {
        return finishWith(ctx, askNameReply(language));
      }
      ctx.state.name = name;
      if (!ctx.state.phone) {
        ctx.state.stage = "ask_phone";
        ctx.state.phonePurpose = "book";
        return finishWith(ctx, askPhoneReply(language));
      }
      if (ctx.state.pendingStartAt && ctx.state.serviceId && ctx.state.staffId) {
        ctx.state.stage = "confirm";
        return finishWith(
          ctx,
          `${summaryFor(ctx, ctx.state.pendingStartAt)}\n\n${t(language, "Shall I book it?", "बुक कर दूँ?", "Book kar dun?")}`,
          [t(language, "Yes", "हाँ", "Haan"), t(language, "No", "नहीं", "Nahi")],
        );
      }
      resetBookingState(ctx);
      return finishWith(ctx, greetingReply(facts, language));
    }

    case "ask_phone": {
      const phone = extractPhone(ctx.text);
      if (!phone) {
        return finishWith(ctx, askPhoneReply(language));
      }
      ctx.state.phone = phone;
      const purpose = ctx.state.phonePurpose ?? "book";
      ctx.state.phonePurpose = undefined;

      if (purpose === "cancel") return beginCancel(ctx);
      if (purpose === "reschedule") return beginReschedule(ctx);

      if (ctx.state.pendingStartAt && ctx.state.serviceId && ctx.state.staffId) {
        if (!ctx.state.name) {
          ctx.state.stage = "ask_name";
          return finishWith(ctx, askNameReply(language));
        }
        ctx.state.stage = "confirm";
        return finishWith(
          ctx,
          `${summaryFor(ctx, ctx.state.pendingStartAt)}\n\n${t(language, "Shall I book it?", "बुक कर दूँ?", "Book kar dun?")}`,
          [t(language, "Yes", "हाँ", "Haan"), t(language, "No", "नहीं", "Nahi")],
        );
      }

      resetBookingState(ctx);
      return finishWith(ctx, greetingReply(facts, language));
    }

    case "confirm": {
      const yes = /\b(yes|yeah|yep|haan|ha|han|confirm|confirmed|ok|okay|book|karo|kar do|kar dena|theek|thik|sure|bilkul)\b/.test(ctx.lower);
      const no = /\b(no|nahi|na|nope|not now|mat karo|cancel)\b/.test(ctx.lower);

      if (no && !yes) {
        resetBookingState(ctx);
        return finishWith(
          ctx,
          t(
            language,
            "No problem — nothing was booked. Want to pick another time?",
            "कोई बात नहीं — कुछ बुक नहीं हुआ। दूसरा समय चुनना है?",
            "Koi baat nahi — kuch book nahi hua. Doosra time chunna hai?",
          ),
          [t(language, "Tomorrow", "कल", "Kal"), t(language, "Prices", "कीमतें", "Prices")],
        );
      }

      if (!yes) {
        return finishWith(
          ctx,
          t(language, "Please reply YES to confirm or NO to change the time.", "कन्फर्म के लिए हाँ या समय बदलने के लिए नहीं लिखें।", "Confirm ke liye YES ya time change karne ke liye NO likhein."),
          [t(language, "Yes", "हाँ", "Haan"), t(language, "No", "नहीं", "Nahi")],
        );
      }

      if (!ctx.state.serviceId || !ctx.state.staffId || !ctx.state.pendingStartAt || !ctx.state.phone) {
        resetBookingState(ctx);
        return finishWith(ctx, greetingReply(facts, language));
      }
      if (!ctx.state.name) {
        ctx.state.stage = "ask_name";
        return finishWith(ctx, askNameReply(language));
      }

      try {
        const booking = await createBookingTool({
          tenant: ctx.tenant,
          serviceId: ctx.state.serviceId,
          staffId: ctx.state.staffId,
          startAt: ctx.state.pendingStartAt,
          name: ctx.state.name,
          phone: ctx.state.phone,
          source: input.channel === "WHATSAPP" ? "WHATSAPP" : "AI",
        });

        const when = slotDateTime(booking.startAt.toISOString(), ctx.tenant);
        const token = booking.publicToken;
        const paymentLink = `${appUrl()}/b/${ctx.tenant.slug}/confirm/${token}`;
        const message = booking.requiresPayment
          ? t(
              language,
              `Booked! ${booking.service.name} with ${booking.staff.name} on ${when}. I've held the slot for 15 minutes — pay the ${formatInr(
                booking.depositInr,
              )} deposit here: ${paymentLink}`,
              `बुक हो गया! ${booking.service.name}, ${when}. स्लॉट 15 मिनट के लिए रोका है — ${formatInr(
                booking.depositInr,
              )} डिपॉज़िट यहाँ दें: ${paymentLink}`,
              `Book ho gaya! ${booking.service.name}, ${when}. Slot 15 minute ke liye hold hai — ${formatInr(
                booking.depositInr,
              )} deposit yahan dein: ${paymentLink}`,
            )
          : t(
              language,
              `Confirmed! ${booking.service.name} with ${booking.staff.name} on ${when}. A WhatsApp confirmation is on its way.`,
              `कन्फर्म! ${booking.service.name}, ${when}. WhatsApp पर कन्फर्मेशन भेजा जा रहा है।`,
              `Confirm! ${booking.service.name}, ${when}. WhatsApp par confirmation bheja ja raha hai.`,
            );

        const savedPhone = ctx.state.phone;
        const savedName = ctx.state.name;
        resetBookingState(ctx);
        ctx.state.phone = savedPhone;
        ctx.state.name = savedName;
        ctx.state.lastBookingToken = token;

        return {
          reply: message,
          state: ctx.state,
          handedOff: false,
          language,
          quickReplies: booking.requiresPayment
            ? []
            : [t(language, "Book another", "और बुक करें", "Aur book karein"), t(language, "Cancel booking", "बुकिंग कैंसिल", "Cancel booking")],
          bookingToken: token,
          paymentRequired: booking.requiresPayment,
          depositInr: booking.depositInr,
        };
      } catch (error) {
        const detail = error instanceof Error ? error.message : "";
        if (/no longer available|just booked|overlap|not available/i.test(detail)) {
          const serviceId = ctx.state.serviceId;
          const dateKey = ctx.state.dateKey ?? todayKey(ctx.tenant.timezone);
          resetBookingState(ctx);
          if (serviceId) {
            const retry = await offerAvailability(
              { ...ctx, state: ctx.state },
              {
                serviceId,
                dateKey,
                intro: t(
                  language,
                  "That slot was just taken. Here are the remaining times:",
                  "वह स्लॉट अभी बुक हो गया। बाकी समय:",
                  "Woh slot abhi book ho gaya. Baaki times:",
                ),
              },
            );
            return retry;
          }
        }
        ctx.state.stage = "ask_phone";
        return finishWith(
          ctx,
          t(
            language,
            "I couldn't complete that booking. Please try again, or pick a different time.",
            "बुकिंग पूरी नहीं हो सकी। कृपया फिर कोशिश करें या दूसरा समय चुनें।",
            "Booking poori nahi ho saki. Please dobara try karein ya doosra time chunein.",
          ),
        );
      }
    }

    case "choose_service": {
      const index = pickIndex(ctx.lower, facts.services.length);
      const service = index !== null ? facts.services[index] : matchService(ctx.text, facts);
      if (!service) {
        return finishWith(ctx, servicesReply(facts, language), facts.services.slice(0, 3).map((item) => item.name));
      }
      ctx.state.serviceId = service.id;
      if (ctx.state.dateKey) {
        return offerAvailability(ctx, { serviceId: service.id, dateKey: ctx.state.dateKey, staffId: ctx.state.staffId, preferredTime: parseTimeOfDay(ctx.text) });
      }
      ctx.state.stage = "choose_date";
      return finishWith(
        ctx,
        `${service.name} — ${formatInr(service.priceInr)} · ${service.durationMin} min.\n${askDateReply(language)}`,
        [t(language, "Today", "आज", "Aaj"), t(language, "Tomorrow", "कल", "Kal")],
      );
    }

    case "choose_date": {
      const dateKey = parseDateKeyFromText(ctx.text, ctx.tenant.timezone, now);
      if (!dateKey) {
        const service = matchService(ctx.text, facts);
        if (service) {
          ctx.state.serviceId = service.id;
        }
        return finishWith(ctx, askDateReply(language), [t(language, "Today", "आज", "Aaj"), t(language, "Tomorrow", "कल", "Kal")]);
      }
      if (!ctx.state.serviceId) {
        const service = matchService(ctx.text, facts);
        if (service) ctx.state.serviceId = service.id;
      }
      if (!ctx.state.serviceId) {
        ctx.state.stage = "choose_service";
        ctx.state.dateKey = dateKey;
        return finishWith(ctx, servicesReply(facts, language), facts.services.slice(0, 3).map((item) => item.name));
      }
      return offerAvailability(ctx, { serviceId: ctx.state.serviceId, dateKey, staffId: ctx.state.staffId, preferredTime: parseTimeOfDay(ctx.text) });
    }

    case "choose_time": {
      const picked = pickOfferedSlot(ctx.text, ctx.state, ctx.tenant);
      if (picked) {
        ctx.state.pendingStartAt = picked.startAt;
        ctx.state.staffId = picked.staffId;
        if (!ctx.state.name) {
          ctx.state.stage = "ask_name";
          return finishWith(ctx, askNameReply(language), ctx.state.phone ? [] : []);
        }
        if (!ctx.state.phone) {
          ctx.state.stage = "ask_phone";
          ctx.state.phonePurpose = "book";
          return finishWith(ctx, askPhoneReply(language));
        }
        ctx.state.stage = "confirm";
        return finishWith(
          ctx,
          `${summaryFor(ctx, picked.startAt)}\n\n${t(language, "Shall I book it?", "बुक कर दूँ?", "Book kar dun?")}`,
          [t(language, "Yes", "हाँ", "Haan"), t(language, "No", "नहीं", "Nahi")],
        );
      }

      const dateKey = parseDateKeyFromText(ctx.text, ctx.tenant.timezone, now);
      if (dateKey && dateKey !== ctx.state.dateKey) {
        if (!ctx.state.serviceId) {
          ctx.state.stage = "choose_date";
          return finishWith(ctx, servicesReply(facts, language));
        }
        return offerAvailability(ctx, { serviceId: ctx.state.serviceId, dateKey, staffId: ctx.state.staffId, preferredTime: parseTimeOfDay(ctx.text) });
      }

      const service = matchService(ctx.text, facts);
      if (service && service.id !== ctx.state.serviceId) {
        ctx.state.serviceId = service.id;
        if (ctx.state.dateKey) {
          return offerAvailability(ctx, { serviceId: service.id, dateKey: ctx.state.dateKey, staffId: ctx.state.staffId, preferredTime: parseTimeOfDay(ctx.text) });
        }
      }

      const chips = (ctx.state.offered ?? []).slice(0, 4).map((slot) => timeLabel(new Date(slot.startAt), ctx.tenant.timezone));
      return finishWith(
        ctx,
        t(
          language,
          "I didn't catch a time. Pick one of the slots above, or say another day.",
          "समय समझ नहीं आया। ऊपर दिए स्लॉट में से चुनें, या दूसरा दिन बताएं।",
          "Time samajh nahi aaya. Upar diye slot mein se chunein, ya doosra din batao.",
        ),
        chips,
      );
    }

    case "cancel_pick": {
      const index = pickIndex(ctx.lower, ctx.state.pendingBookings?.length ?? 0);
      if (index === null) {
        return finishWith(
          ctx,
          t(language, "Reply with the number of the booking you want to cancel.", "जिस बुकिंग को कैंसिल करना है उसका नंबर लिखें।", "Jis booking ko cancel karna hai uska number likhein."),
        );
      }
      const booking = ctx.state.pendingBookings?.[index];
      if (!booking) {
        return finishWith(ctx, t(language, "I couldn't find that option.", "वह विकल्प नहीं मिला।", "Woh option nahi mila."));
      }
      ctx.state.cancelBookingId = booking.id;
      ctx.state.stage = "cancel_confirm";
      return finishWith(
        ctx,
        t(
          language,
          `Cancel ${booking.service} on ${booking.label}? Reply YES to confirm.`,
          `${booking.label} की ${booking.service} कैंसिल करें? हाँ लिखें।`,
          `${booking.label} ki ${booking.service} cancel karein? YES likhein.`,
        ),
        [t(language, "Yes, cancel", "हाँ, कैंसिल करें", "Haan, cancel"), t(language, "Keep it", "रहने दें", "Rehne do")],
      );
    }

    case "cancel_confirm": {
      const yes = /\b(yes|yeah|haan|ha|confirm|ok|okay|cancel|karo|kar do|theek|thik)\b/.test(ctx.lower);
      if (!yes) {
        resetBookingState(ctx);
        return finishWith(
          ctx,
          t(language, "Okay, your booking is unchanged.", "ठीक है, आपकी बुकिंग वैसी ही है।", "Theek hai, aapki booking waisi hi hai."),
        );
      }
      if (!ctx.state.cancelBookingId) {
        resetBookingState(ctx);
        return finishWith(ctx, greetingReply(facts, language));
      }
      try {
        const result = await cancelBookingTool(ctx.tenant, ctx.state.cancelBookingId, "Cancelled via AI assistant");
        resetBookingState(ctx);
        const refundText = result.eligible
          ? result.refundAmount > 0
            ? t(
                language,
                `A ${formatInr(result.refundAmount)} refund has been initiated.`,
                `${formatInr(result.refundAmount)} का रिफंड शुरू कर दिया गया है।`,
                `${formatInr(result.refundAmount)} ka refund shuru kar diya gaya hai.`,
              )
            : t(language, "No payment was captured, so there's nothing to refund.", "कोई पेमेंट नहीं हुआ था, रिफंड की ज़रूरत नहीं।", "Koi payment nahi hua tha, refund ki zaroorat nahi.")
          : t(
              language,
              `This is inside the ${facts.cancellationWindowHours}-hour window, so the deposit is non-refundable.`,
              `${facts.cancellationWindowHours} घंटे की अवधि के अंदर होने से डिपॉज़िट रिफंड नहीं होगा।`,
              `${facts.cancellationWindowHours} ghante ki window ke andar hai, isliye deposit refund nahi hoga.`,
            );
        return finishWith(
          ctx,
          `${t(language, "Your booking is cancelled.", "आपकी बुकिंग कैंसिल हो गई।", "Aapki booking cancel ho gayi.")} ${refundText}`,
          [t(language, "Book again", "फिर बुक करें", "Phir book karein")],
        );
      } catch (error) {
        resetBookingState(ctx);
        return finishWith(
          ctx,
          t(
            language,
            "I couldn't cancel that booking. Please contact the team.",
            "वह बुकिंग कैंसिल नहीं हो सकी। कृपया टीम से संपर्क करें।",
            "Woh booking cancel nahi ho saki. Please team se contact karein.",
          ),
        );
      }
    }

    case "reschedule_pick": {
      const index = pickIndex(ctx.lower, ctx.state.pendingBookings?.length ?? 0);
      if (index === null) {
        return finishWith(
          ctx,
          t(language, "Reply with the number of the booking you want to move.", "जिस बुकिंग को बदलना है उसका नंबर लिखें।", "Jis booking ko move karna hai uska number likhein."),
        );
      }
      const booking = ctx.state.pendingBookings?.[index];
      if (!booking) {
        return finishWith(ctx, t(language, "I couldn't find that option.", "वह विकल्प नहीं मिला।", "Woh option nahi mila."));
      }
      ctx.state.rescheduleBookingId = booking.id;
      ctx.state.stage = "reschedule_date";
      return finishWith(
        ctx,
        t(
          language,
          `Moving ${booking.service} (${booking.label}). Which day should it move to?`,
          `${booking.service} (${booking.label}) बदल रहे हैं। किस दिन करना है?`,
          `${booking.service} (${booking.label}) move kar rahe hain. Kis din karna hai?`,
        ),
        [t(language, "Tomorrow", "कल", "Kal"), t(language, "Day after", "परसों", "Parso")],
      );
    }

    case "reschedule_date": {
      const dateKey = parseDateKeyFromText(ctx.text, ctx.tenant.timezone, now);
      if (!dateKey) {
        return finishWith(ctx, askDateReply(language), [t(language, "Tomorrow", "कल", "Kal"), t(language, "Day after", "परसों", "Parso")]);
      }
      const booking = ctx.state.pendingBookings?.find((item) => item.id === ctx.state.rescheduleBookingId);
      if (!booking || !ctx.state.rescheduleBookingId) {
        resetBookingState(ctx);
        return finishWith(ctx, greetingReply(facts, language));
      }
      const slots = await checkAvailabilityTool({
        tenant: ctx.tenant,
        serviceId: booking.serviceId,
        dateKey,
        staffId: booking.staffId,
        now,
      });
      if (slots.length === 0) {
        const next = await nextAvailableDatesTool({
          tenant: ctx.tenant,
          serviceId: booking.serviceId,
          fromKey: dateKey,
          days: 6,
          staffId: booking.staffId,
          now,
        });
        return finishWith(
          ctx,
          `${t(language, "No open slots on that day.", "उस दिन कोई स्लॉट नहीं है।", "Us din koi slot nahi hai.")} ${
            next.length
              ? `${t(language, "Next open:", "अगली उपलब्ध:", "Next open:")} ${next.slice(0, 3).map((item) => shortDate(item.dateKey)).join(", ")}`
              : ""
          }`,
          next.slice(0, 3).map((item) => shortDate(item.dateKey)),
        );
      }
      const offered = filterByTimeOfDay(slots, parseTimeOfDay(ctx.text), ctx.tenant.timezone).slice(0, 6);
      ctx.state.offered = offered;
      ctx.state.dateKey = dateKey;
      ctx.state.stage = "reschedule_time";
      return finishWith(
        ctx,
        `${t(language, "Open times:", "उपलब्ध समय:", "Available times:")}\n${offered
          .map((slot, index) => `${index + 1}. ${slot.label}`)
          .join("\n")}\n\n${t(language, "Which time works?", "कौन सा समय ठीक है?", "Kaunsa time theek hai?")}`,
        offered.slice(0, 4).map((slot) => timeLabel(new Date(slot.startAt), ctx.tenant.timezone)),
      );
    }

    case "reschedule_time": {
      const picked = pickOfferedSlot(ctx.text, ctx.state, ctx.tenant);
      if (!picked || !ctx.state.rescheduleBookingId) {
        const dateKey = parseDateKeyFromText(ctx.text, ctx.tenant.timezone, now);
        if (dateKey) {
          ctx.state.stage = "reschedule_date";
          return runMockAssistant({ ...input, state: ctx.state, message: ctx.text });
        }
        return finishWith(
          ctx,
          t(language, "Pick one of the times above, or say another day.", "ऊपर के समय में से चुनें, या दूसरा दिन बताएं।", "Upar ke time mein se chunein, ya doosra din batao."),
          (ctx.state.offered ?? []).slice(0, 4).map((slot) => timeLabel(new Date(slot.startAt), ctx.tenant.timezone)),
        );
      }
      try {
        const booking = await rescheduleBookingTool({
          tenant: ctx.tenant,
          bookingId: ctx.state.rescheduleBookingId,
          newStartAt: picked.startAt,
          staffId: picked.staffId,
        });
        resetBookingState(ctx);
        return finishWith(
          ctx,
          t(
            language,
            `Done — moved to ${slotDateTime(booking.startAt.toISOString(), ctx.tenant)}. A fresh reminder will be sent on WhatsApp.`,
            `हो गया — ${slotDateTime(booking.startAt.toISOString(), ctx.tenant)} पर बदल दिया। WhatsApp पर नया रिमाइंडर आएगा।`,
            `Ho gaya — ${slotDateTime(booking.startAt.toISOString(), ctx.tenant)} par move kar diya. WhatsApp par naya reminder aayega.`,
          ),
          [t(language, "Done", "ठीक है", "Done")],
        );
      } catch (error) {
        const detail = error instanceof Error ? error.message : "";
        if (/no longer available|just booked|overlap/i.test(detail)) {
          ctx.state.stage = "reschedule_date";
          return runMockAssistant({ ...input, state: ctx.state, message: ctx.state.dateKey ?? "tomorrow" });
        }
        resetBookingState(ctx);
        return finishWith(
          ctx,
          t(language, "I couldn't move that booking. Please try another time or contact the team.", "बुकिंग नहीं बदल सकी। दूसरा समय चुनें या टीम से संपर्क करें।", "Booking move nahi ho saki. Doosra time chunein ya team se contact karein."),
        );
      }
    }
  }

  if (PAY_RE.test(ctx.lower) && ctx.state.lastBookingToken) {
    return finishWith(
      ctx,
      t(
        language,
        `Here's your payment link: ${appUrl()}/b/${ctx.tenant.slug}/confirm/${ctx.state.lastBookingToken}`,
        `आपका पेमेंट लिंक: ${appUrl()}/b/${ctx.tenant.slug}/confirm/${ctx.state.lastBookingToken}`,
        `Aapka payment link: ${appUrl()}/b/${ctx.tenant.slug}/confirm/${ctx.state.lastBookingToken}`,
      ),
    );
  }

  if (CANCEL_RE.test(ctx.lower)) {
    return beginCancel(ctx);
  }

  if (RESCHEDULE_RE.test(ctx.lower)) {
    return beginReschedule(ctx);
  }

  if (PRICE_RE.test(ctx.lower)) {
    const service = matchService(ctx.text, facts);
    return finishWith(ctx, priceReply(facts, service, language), facts.services.slice(0, 3).map((item) => item.name));
  }

  if (POLICY_RE.test(ctx.lower)) {
    return finishWith(ctx, policyReply(facts, language));
  }

  if (ADDRESS_RE.test(ctx.lower)) {
    return finishWith(ctx, addressReply(facts, language));
  }

  if (HOURS_RE.test(ctx.lower)) {
    return finishWith(ctx, hoursReply(facts, language));
  }

  if (BOOK_RE.test(ctx.lower)) {
    const service = matchService(ctx.text, facts);
    const dateKey = parseDateKeyFromText(ctx.text, ctx.tenant.timezone, now);
    const staff = matchStaff(ctx.text, facts);
    if (service) {
      ctx.state.serviceId = service.id;
      if (dateKey) {
        return offerAvailability(ctx, { serviceId: service.id, dateKey, staffId: staff?.id, preferredTime: parseTimeOfDay(ctx.text) });
      }
      ctx.state.stage = "choose_date";
      return finishWith(
        ctx,
        `${service.name} — ${formatInr(service.priceInr)} · ${service.durationMin} min.\n${askDateReply(language)}`,
        [t(language, "Today", "आज", "Aaj"), t(language, "Tomorrow", "कल", "Kal")],
      );
    }
    if (dateKey) {
      ctx.state.dateKey = dateKey;
      ctx.state.stage = "choose_service";
      return finishWith(ctx, servicesReply(facts, language), facts.services.slice(0, 3).map((item) => item.name));
    }
    ctx.state.stage = "choose_service";
    return finishWith(ctx, servicesReply(facts, language), facts.services.slice(0, 3).map((item) => item.name));
  }

  const faq = faqReply(facts, ctx.text);
  if (faq) {
    return finishWith(ctx, faq);
  }

  if (GREETING_RE.test(ctx.lower)) {
    return finishWith(ctx, greetingReply(facts, language), [t(language, "Book an appointment", "अपॉइंटमेंट बुक करें", "Appointment book"), t(language, "Prices", "कीमतें", "Prices")]);
  }

  if (THANKS_RE.test(ctx.lower)) {
    return finishWith(
      ctx,
      t(language, "You're welcome! Anything else I can help with?", "आपका स्वागत है! और कुछ मदद चाहिए?", "Aapka swagat hai! Aur kuch help chahiye?"),
    );
  }

  const guessService = matchService(ctx.text, facts);
  const guessDate = parseDateKeyFromText(ctx.text, ctx.tenant.timezone, now);
  if (guessService && guessDate) {
    ctx.state.serviceId = guessService.id;
    return offerAvailability(ctx, { serviceId: guessService.id, dateKey: guessDate, preferredTime: parseTimeOfDay(ctx.text) });
  }
  if (guessService) {
    ctx.state.serviceId = guessService.id;
    ctx.state.stage = "choose_date";
    return finishWith(
      ctx,
      `${guessService.name} — ${formatInr(guessService.priceInr)} · ${guessService.durationMin} min.\n${askDateReply(language)}`,
      [t(language, "Today", "आज", "Aaj"), t(language, "Tomorrow", "कल", "Kal")],
    );
  }
  if (guessDate) {
    ctx.state.dateKey = guessDate;
    ctx.state.stage = "choose_service";
    return finishWith(ctx, servicesReply(facts, language), facts.services.slice(0, 3).map((item) => item.name));
  }

  return finishWith(
    ctx,
    t(
      language,
      "I can help with live slots, booking, rescheduling, cancellation, prices, and timings. Try “Haircut tomorrow” — or type HUMAN to reach the team.",
      "मैं लाइव स्लॉट, बुकिंग, रीशेड्यूल, कैंसिलेशन, कीमत और समय में मदद कर सकता हूँ। “Haircut tomorrow” लिखें — या टीम से बात करने के लिए HUMAN लिखें।",
      "Main live slots, booking, reschedule, cancellation, prices aur timings mein help kar sakta hoon. “Haircut tomorrow” try karein — ya team se baat karne ke liye HUMAN likhein.",
    ),
    [t(language, "Book an appointment", "अपॉइंटमेंट बुक करें", "Appointment book"), t(language, "Prices", "कीमतें", "Prices"), t(language, "Talk to human", "इंसान से बात", "Human se baat")],
  );
}
