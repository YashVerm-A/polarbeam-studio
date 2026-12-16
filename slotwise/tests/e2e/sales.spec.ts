import { expect, test } from "@playwright/test";
import { existsSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL && existsSync(".env")) {
  process.loadEnvFile(".env");
}

test.describe("sales site and setup requests", () => {
  test("pricing sends a visitor to /start and stores the setup request", async ({ page }) => {
    const suffix = `${Date.now()}`.slice(-8);
    const email = `e2e-lead-${suffix}@example.test`;
    const phone = `98${suffix}`;
    const prisma = new PrismaClient();

    try {
      await page.goto("/");
      await expect(page.locator("body")).not.toContainText(/whatsapp|wa\.me/i);
      await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
      await expect(page.getByRole("link", { name: /^Call\b/i })).toHaveCount(0);
      await expect(page.getByRole("link", { name: /start setup/i }).first()).toBeVisible();
      await expect(page.getByRole("link", { name: "hello@polarbeam.dev" }).first()).toBeVisible();
      await expect(page.getByText("₹1,499").first()).toBeVisible();
      await expect(page.getByText("₹2,999").first()).toBeVisible();
      await expect(page.getByText("₹4,999").first()).toBeVisible();

      await page.goto("/start?plan=growth");
      await expect(page.locator("body")).not.toContainText(/whatsapp|wa\.me/i);
      await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
      await expect(page.getByRole("link", { name: /^Call\b/i })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "hello@polarbeam.dev" }).first()).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Tell us about your business.");
      await expect(page.locator('input[name="plan"][value="growth"]')).toBeChecked();

      await page.getByLabel("Your name").fill("E2E Lead");
      await page.getByLabel("Business name").fill(`E2E Salon ${suffix}`);
      await page.getByLabel("Phone number").fill(phone);
      await page.getByLabel(/^Email/).fill(email);
      await page.getByLabel(/^City/).fill("Pune");
      await page.getByLabel("Business type").selectOption("salon");
      await page.getByLabel("Locations").fill("2");
      await page
        .getByLabel(/Anything we should know/)
        .fill("Two chairs. Looking for online booking and UPI deposits.");
      await page.getByRole("checkbox", { name: /privacy policy/i }).check();
      await page.getByTestId("lead-submit").click();

      await expect(page.getByRole("heading", { name: "Request received." })).toBeVisible();
      await expect(page.getByText(`E2E Salon ${suffix}`)).toBeVisible();
      await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
      await expect(page.locator('a[href="mailto:hello@polarbeam.dev"]').last()).toBeVisible();

      await expect
        .poll(async () => {
          const lead = await prisma.lead.findFirst({
            where: { email },
            orderBy: { createdAt: "desc" },
          });
          return lead?.phone ?? null;
        })
        .toBe(`+91${phone}`);
      const lead = await prisma.lead.findFirstOrThrow({ where: { email } });
      expect(lead.plan).toBe("growth");
      expect(lead.locations).toBe(2);
      expect(lead.businessType).toBe("salon");
      expect(lead.city).toBe("Pune");
      expect(lead.consentAt).toBeInstanceOf(Date);
    } finally {
      await prisma.lead.deleteMany({ where: { email } });
      await prisma.$disconnect();
    }
  });

  test("legal pages are reachable from the sales footer", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator("footer").last();
    await expect(footer.getByRole("link", { name: "Privacy" })).toBeVisible();
    await footer.getByRole("link", { name: "Privacy" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy policy");

    await page.goto("/terms");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Terms of service");
    await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);

    await page.goto("/refund-policy");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Refund policy");
    await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  });
});
