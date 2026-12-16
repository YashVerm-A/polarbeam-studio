import { describe, expect, it } from "vitest";
import { leadSchema } from "@/lib/validation/leads";

const validLead = {
  name: "Asha Rao",
  businessName: "Glow Studio",
  phone: "+91 98765 43210",
  email: "asha@glowstudio.in",
  city: "Pune",
  businessType: "salon",
  locations: 2,
  plan: "growth",
  message: "Two chairs, need online booking and UPI deposits.",
  consent: true,
};

describe("leadSchema", () => {
  it("accepts a complete setup request and normalizes the phone", () => {
    const parsed = leadSchema.parse(validLead);
    expect(parsed.phone).toBe("+919876543210");
    expect(parsed.name).toBe("Asha Rao");
    expect(parsed.plan).toBe("growth");
    expect(parsed.locations).toBe(2);
  });

  it("normalizes 10-digit, spaced, hyphenated and +91 phone formats", () => {
    for (const phone of ["9876543210", "91-9876543210", "(98765) 43210", "+91 9876543210"]) {
      expect(leadSchema.parse({ ...validLead, phone }).phone).toBe("+919876543210");
    }
  });

  it("rejects invalid phone numbers", () => {
    for (const phone of ["12345", "5876543210", "+1 415 555 0100", "98765 4321"]) {
      const result = leadSchema.safeParse({ ...validLead, phone });
      expect(result.success, phone).toBe(false);
    }
  });

  it("requires the consent checkbox", () => {
    const result = leadSchema.safeParse({ ...validLead, consent: false });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toMatch(/privacy policy/i);
    }
  });

  it("treats empty optional strings as absent", () => {
    const parsed = leadSchema.parse({
      ...validLead,
      email: "",
      city: "",
      businessType: "",
      plan: "",
      message: "",
    });
    expect(parsed.email).toBeUndefined();
    expect(parsed.city).toBeUndefined();
    expect(parsed.businessType).toBeUndefined();
    expect(parsed.plan).toBeUndefined();
    expect(parsed.message).toBeUndefined();
  });

  it("rejects unknown plan and business type values", () => {
    expect(leadSchema.safeParse({ ...validLead, plan: "enterprise" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...validLead, businessType: "restaurant" }).success).toBe(false);
  });

  it("coerces locations and enforces the 1–20 range", () => {
    expect(leadSchema.parse({ ...validLead, locations: "3" }).locations).toBe(3);
    expect(leadSchema.safeParse({ ...validLead, locations: 0 }).success).toBe(false);
    expect(leadSchema.safeParse({ ...validLead, locations: 21 }).success).toBe(false);
  });

  it("enforces name, business and message length limits", () => {
    expect(leadSchema.safeParse({ ...validLead, name: "A" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...validLead, businessName: "X" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...validLead, message: "x".repeat(1001) }).success).toBe(false);
    expect(leadSchema.safeParse({ ...validLead, email: "not-an-email" }).success).toBe(false);
  });
});
