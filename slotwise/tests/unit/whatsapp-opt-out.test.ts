import { describe, expect, it } from "vitest";
import { isOptOut, OPT_IN_KEYWORDS, OPT_OUT_KEYWORDS } from "@/lib/whatsapp/client";

describe("WhatsApp opt-out keywords", () => {
  it("matches every supported opt-out word regardless of case and padding", () => {
    for (const keyword of OPT_OUT_KEYWORDS) {
      expect(isOptOut(keyword)).toBe(true);
      expect(isOptOut(`  ${keyword.toUpperCase()}  `)).toBe(true);
    }
  });

  it("does not opt out on conversational text that merely contains the word", () => {
    expect(isOptOut("please stop by tomorrow")).toBe(false);
    expect(isOptOut("I want to stop my haircut booking")).toBe(false);
    expect(isOptOut("start")).toBe(false);
    expect(isOptOut("")).toBe(false);
  });

  it("keeps opt-in keywords separate", () => {
    expect(OPT_IN_KEYWORDS).toContain("start");
    expect(isOptOut("start")).toBe(false);
  });
});
