import { describe, expect, it } from "vitest";
import { changePasswordSchema } from "@/lib/validation/security";

const valid = {
  currentPassword: "temp-password-1",
  newPassword: "a-strong-new-password",
  confirmPassword: "a-strong-new-password",
};

describe("changePasswordSchema", () => {
  it("accepts a matching strong new password", () => {
    const parsed = changePasswordSchema.parse(valid);
    expect(parsed.newPassword).toBe("a-strong-new-password");
  });

  it("rejects new passwords shorter than 10 characters", () => {
    const result = changePasswordSchema.safeParse({
      ...valid,
      newPassword: "short123",
      confirmPassword: "short123",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => /10 characters/i.test(issue.message))).toBe(true);
    }
  });

  it("rejects whitespace-only padding under 10 non-space characters", () => {
    const result = changePasswordSchema.safeParse({
      ...valid,
      newPassword: "   abc   ",
      confirmPassword: "   abc   ",
    });
    expect(result.success).toBe(false);
  });

  it("rejects mismatched confirmation", () => {
    const result = changePasswordSchema.safeParse({
      ...valid,
      confirmPassword: "a-different-password",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => /do not match/i.test(issue.message))).toBe(true);
    }
  });

  it("rejects reusing the current password", () => {
    const result = changePasswordSchema.safeParse({
      ...valid,
      newPassword: valid.currentPassword,
      confirmPassword: valid.currentPassword,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => /already using/i.test(issue.message))).toBe(true);
    }
  });

  it("rejects passwords over 72 characters", () => {
    const long = "a".repeat(73);
    const result = changePasswordSchema.safeParse({
      ...valid,
      newPassword: long,
      confirmPassword: long,
    });
    expect(result.success).toBe(false);
  });

  it("requires current password and confirmation", () => {
    expect(changePasswordSchema.safeParse({ ...valid, currentPassword: "" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ ...valid, confirmPassword: "" }).success).toBe(false);
  });
});
