import { expect, test } from "@playwright/test";

test.describe("Hinglish assistant", () => {
  test("answers a Hinglish availability question from live data", async ({ page }) => {
    await page.goto("/b/demo-salon");

    await page.getByRole("button", { name: /chat with the booking assistant/i }).click();
    const input = page.getByRole("textbox", { name: "Message the assistant" });
    await input.fill("Hi, kal shaam haircut available hai?");
    await page.getByRole("button", { name: "Send message" }).click();

    const transcript = page.getByRole("dialog");
    await expect(transcript).toContainText(/Signature haircut/i);
    await expect(transcript).toContainText(/\d{1,2}:\d{2}\s*(AM|PM)/i);
  });
});
