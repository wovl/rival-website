import { describe, expect, it } from "vitest";
import { ALL_TABS, GUILD_NAV, findTab } from "@/components/dashboard/nav";

describe("Dashboard feature navigation", () => {
  it("gives every server feature a unique settings route", () => {
    const ids = ALL_TABS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(30);
  });

  it("includes the core moderation, security, community and voice tools in greed's groups", () => {
    const ids = ALL_TABS.map((item) => item.id);
    for (const required of ["overview", "assistant", "analytics", "general", "moderation", "logging", "tickets", "antinuke", "automod", "verification", "greetings", "leveling", "giveaways", "voicemaster", "music", "botprofile"]) {
      expect(ids).toContain(required);
    }
    expect(GUILD_NAV.map((group) => group.group)).toEqual(["Server", "Moderation", "Security", "Community", "Voice", "Customization"]);
  });

  it("sends old links to the page that replaced them", () => {
    expect(findTab("customization")?.id).toBe("botprofile");
    expect(findTab("leaderboard")?.id).toBe("leaderboards");
  });
});
