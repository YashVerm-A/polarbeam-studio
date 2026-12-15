export type PlanKey = "starter" | "growth" | "multi";

export type Plan = {
  key: PlanKey;
  name: string;
  monthly: number;
  setup: number;
  body: string;
  accent: boolean;
};

export const PLANS: Plan[] = [
  {
    key: "starter",
    name: "Starter",
    monthly: 2499,
    setup: 14999,
    body: "One location, booking page, reminders, deposits, dashboard.",
    accent: false,
  },
  {
    key: "growth",
    name: "Growth",
    monthly: 4999,
    setup: 24999,
    body: "Everything in Starter plus the AI assistant, WhatsApp automation, risk scoring, and analytics.",
    accent: true,
  },
  {
    key: "multi",
    name: "Multi-site",
    monthly: 9999,
    setup: 49999,
    body: "Up to five locations, consolidated reporting, priority support, and custom policies.",
    accent: false,
  },
];

export const PRICING_NOTE =
  "Prices exclude GST. WhatsApp/Meta conversation charges and Razorpay fees are passed through at cost. Final scope is confirmed on the setup call.";

export function planByKey(key: string | undefined | null): Plan | undefined {
  if (!key) return undefined;
  return PLANS.find((plan) => plan.key === key.toLowerCase());
}

export function planLabel(key: string | undefined | null) {
  const plan = planByKey(key);
  return plan ? `${plan.name} — ₹${plan.monthly.toLocaleString("en-IN")}/month + ₹${plan.setup.toLocaleString("en-IN")} setup` : undefined;
}

export const BUSINESS_TYPES = [
  { value: "salon", label: "Salon / spa / barber" },
  { value: "clinic", label: "Clinic / dental / wellness" },
  { value: "gym", label: "Gym / fitness studio" },
  { value: "tutor", label: "Tutor / coaching" },
  { value: "studio", label: "Creative / photography studio" },
  { value: "other", label: "Other appointment business" },
] as const;

export type BusinessType = (typeof BUSINESS_TYPES)[number]["value"];
