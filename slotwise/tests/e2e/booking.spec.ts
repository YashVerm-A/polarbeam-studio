import { expect, test } from "@playwright/test";

test.describe("public booking to owner dashboard", () => {
  test("books a salon appointment with a mock deposit and shows it on the dashboard", async ({ page }) => {
    const phone = `9${String(Date.now()).slice(-9)}`;
    const name = `E2E Tester ${phone.slice(-4)}`;

    await page.goto("/b/demo-salon");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Glow & Co.");

    await page.getByTestId("service-option").filter({ hasText: "Signature haircut" }).first().click();

    await page.getByTestId("staff-option-any").click();

    const dates = page.getByTestId("date-option");
    const dateCount = await dates.count();
    expect(dateCount).toBeGreaterThan(0);

    let slots = 0;
    for (let index = 0; index < Math.min(dateCount, 10); index += 1) {
      const response = page.waitForResponse(
        (candidate) => candidate.url().includes("/api/public/availability") && candidate.ok(),
      );
      await dates.nth(index).click();
      await response;
      await page.waitForTimeout(200);
      slots = await page.getByTestId("slot-option").count();
      if (slots > 0) break;
    }
    expect(slots, "expected at least one open slot in the next 10 days").toBeGreaterThan(0);

    const slotText = await page.getByTestId("slot-option").first().innerText();
    await page.getByTestId("slot-option").first().click();
    await page.getByRole("button", { name: /^continue$/i }).click();

    await page.getByTestId("booking-name").fill(name);
    await page.getByTestId("booking-phone").fill(phone);
    await page.getByTestId("booking-submit").click();

    const payButton = page.getByTestId("pay-deposit");
    await expect(payButton).toBeVisible();
    await expect(payButton).toContainText(/₹\d+/);
    await payButton.click();

    await expect(page.getByTestId("booking-confirmed")).toBeVisible();
    await expect(page.getByTestId("booking-confirmed")).toContainText(/booked|confirmed/i);

    const receiptLink = page.getByRole("link", { name: /view receipt/i });
    await receiptLink.click();
    await page.waitForURL(/\/b\/demo-salon\/confirm\//);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/confirmed/i);
    await expect(page.getByText(name)).toBeVisible();
    await expect(page.getByText("Signature haircut & finish").first()).toBeVisible();

    // Log in as the salon owner and find the booking by phone.
    await page.goto("/login");
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await page.waitForURL(/\/dashboard$/);

    await page.goto(`/dashboard/bookings?q=${encodeURIComponent(phone)}`);
    await expect(page.getByRole("heading", { name: "Bookings" })).toBeVisible();
    await expect(page.getByText(name)).toBeVisible();
    await expect(page.getByText(/(low|medium|high) risk/i).first()).toBeVisible();
    await expect(page.getByText("Deposit paid", { exact: true })).toBeVisible();

    // Dashboard analytics render with real numbers.
    await page.goto("/dashboard/analytics");
    await expect(page.getByRole("heading", { name: "Analytics" })).toBeVisible();
    await expect(page.getByText("Revenue", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("No-show rate", { exact: false }).first()).toBeVisible();

    // Keep the slot time in the trace for debugging.
    test.info().annotations.push({ type: "slot", description: slotText.replace(/\n/g, " ") });
  });
});
