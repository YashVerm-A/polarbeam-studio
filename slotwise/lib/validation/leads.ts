import { z } from "zod";
import { phoneSchema } from "@/lib/validation/schemas";

const optionalText = (max: number) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().max(max).optional(),
  );

const optionalEmail = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().email("Enter a valid email address.").max(120).optional(),
);

export const leadSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  businessName: z.string().trim().min(2, "Enter your business name.").max(100),
  phone: phoneSchema,
  email: optionalEmail,
  city: optionalText(80),
  businessType: z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.enum(["salon", "clinic", "gym", "tutor", "studio", "other"]).optional(),
    ),
  locations: z.coerce.number().int().min(1).max(20).default(1),
  plan: z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.enum(["starter", "growth", "multi"]).optional(),
    ),
  message: optionalText(1000),
  consent: z.literal(true, {
    errorMap: () => ({ message: "Please agree to the privacy policy so we can contact you." }),
  }),
});

export type LeadInput = z.infer<typeof leadSchema>;
