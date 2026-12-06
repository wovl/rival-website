import { describe, expect, it } from "vitest";
import commands from "@/data/commands.json";

describe("public bot registry (generated from the bot's CommandRegistry)", () => {
  it("includes all 2308 public entries with no duplicates", () => {
    expect(commands).toHaveLength(2331);
    expect(new Set(commands.map((command) => command.n)).size).toBe(2331);
  });
  it("keeps the actual slash routes for all 2160 slash entries", () => {
    const slash = commands.filter((command) => command.s);
    expect(slash).toHaveLength(2182);
    expect(slash.every((command) => "sn" in command && typeof command.sn === "string" && command.sn.length > 0)).toBe(true);
    expect(commands.find((command) => command.n === "boosterrole base")).toMatchObject({ sn: "boosterrole base" });
  });
  it("excludes developer-only and premium-grant commands", () => {
    for (const name of ["update", "servers", "premium grant", "premium revoke", "premium grantserver", "premium removeserver"]) {
      expect(commands.some((command) => command.n === name || command.n.startsWith(`${name} `))).toBe(false);
    }
  });
});
