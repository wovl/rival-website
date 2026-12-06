import { describe, expect, it } from "vitest";
import { PLANS } from "@/routes/premium";

describe("premium pricing (mirrors the bot's core/premium.js)", () => {
  it("sells monthly at £6.99 and yearly at £59.99", () => {
    expect(PLANS.find((plan) => plan.key === "monthly")?.price).toBe(6.99);
    expect(PLANS.find((plan) => plan.key === "yearly")?.price).toBe(59.99);
  });
  it("gives one premium server per purchase", () => {
    for (const plan of PLANS) expect(plan.slots).toBe(1);
  });
});
