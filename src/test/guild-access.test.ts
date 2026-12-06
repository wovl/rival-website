import { describe, expect, it } from "vitest";
import { canManageGuild } from "@/lib/guild-access";

describe("Server management access", () => {
  it("allows the server owner", () => { expect(canManageGuild("owner", "owner", [], [])).toBe(true); });
  it("allows Manage Server permission 32", () => { expect(canManageGuild("owner", "manager", ["role"], [{ id: "role", permissions: "32" }])).toBe(true); });
  it("allows Administrator permission 8", () => { expect(canManageGuild("owner", "admin", ["role"], [{ id: "role", permissions: "8" }])).toBe(true); });
  it("denies a member without management permissions", () => { expect(canManageGuild("owner", "member", ["role"], [{ id: "role", permissions: "1024" }])).toBe(false); });
  it("does not count roles the member does not hold", () => { expect(canManageGuild("owner", "member", [], [{ id: "admin", permissions: "8" }])).toBe(false); });
});