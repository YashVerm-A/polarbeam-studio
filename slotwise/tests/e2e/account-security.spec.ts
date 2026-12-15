import { expect, test } from "@playwright/test";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL && existsSync(".env")) {
  process.loadEnvFile(".env");
}

test.describe("owner password change", () => {
  test("changes the generated password and signs in again with the new one", async ({ page }) => {
    const prisma = new PrismaClient();
    const suffix = randomUUID().slice(0, 8);
    const email = `e2e-owner-${suffix}@example.test`;
    const tempPassword = `temp-${suffix}-pass`;
    const newPassword = `new-strong-${suffix}`;
    let tenantId: string | null = null;

    try {
      const tenant = await prisma.tenant.create({
        data: {
          slug: `e2e-security-${suffix}`,
          name: "E2E Security Salon",
          tagline: "Password change test",
          description: "Temporary tenant created by the Playwright suite.",
          phone: "+919900000000",
          email,
          address: "Test address, Mumbai",
          timezone: "Asia/Kolkata",
          slotIntervalMin: 15,
          depositPercent: 0,
          cancellationWindowHours: 24,
          refundPolicy: "Full refund up to 24 hours before the appointment.",
          faqs: [],
        },
      });
      tenantId = tenant.id;
      await prisma.user.create({
        data: {
          tenantId: tenant.id,
          email,
          name: "E2E Owner",
          passwordHash: await hash(tempPassword, 10),
          role: "OWNER",
        },
      });

      await page.goto("/login");
      await page.locator("#email").fill(email);
      await page.locator("#password").fill(tempPassword);
      await page.getByRole("button", { name: /^sign in$/i }).click();
      await page.waitForURL(/\/dashboard$/);

      await page.goto("/dashboard/settings");
      await expect(page.getByRole("heading", { name: "Security" })).toBeVisible();
      await page.locator("#security-current").fill(tempPassword);
      await page.locator("#security-new").fill(newPassword);
      await page.locator("#security-confirm").fill(newPassword);
      await page.getByTestId("change-password-submit").click();

      await page.waitForURL(/\/login\?passwordChanged=1/);
      await expect(page.getByText("Password changed.")).toBeVisible();

      await page.locator("#email").fill(email);
      await page.locator("#password").fill(newPassword);
      await page.getByRole("button", { name: /^sign in$/i }).click();
      await page.waitForURL(/\/dashboard$/);
      await expect(page.getByText("Owner dashboard")).toBeVisible({ timeout: 15_000 });
    } finally {
      if (tenantId) {
        await prisma.tenant.deleteMany({ where: { id: tenantId } });
      }
      await prisma.$disconnect();
    }
  });
});
