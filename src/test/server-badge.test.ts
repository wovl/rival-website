import { describe, expect, it } from "vitest";
import { serverBadge } from "@/lib/server-badge";

describe("scrolling server badges", () => {
  it("prefers the discovery badge for discoverable servers", () => {
    expect(serverBadge({ discoverable: true, boosted: true, community: true })).toBe("discoverable");
  });
  it("shows a boost badge for boosted servers", () => {
    expect(serverBadge({ boosted: true, community: true })).toBe("boosted");
  });
  it("shows the community badge for unboosted community servers", () => {
    expect(serverBadge({ boosted: false, community: true })).toBe("community");
  });
  it("shows nothing for servers without a qualifying status", () => {
    expect(serverBadge({ boosted: false, community: false, discoverable: false })).toBeNull();
  });
});