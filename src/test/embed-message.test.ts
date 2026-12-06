import { describe, expect, it } from "vitest";
import { embedMessageSchema, ownsEmbed, publishEmbedSchema } from "@/lib/embed-message";

describe("Community embeds", () => {
  it("preserves the complete published embed for preview and code", () => {
    const message = {
      content: "Hello",
      embeds: [
        {
          title: "Welcome",
          description: "**Enjoy your stay**",
          color: 123,
          thumbnail: { url: "https://example.org/avatar.png" },
          author: { name: "hesis" },
          fields: [{ name: "Rules", value: "Be kind", inline: true }],
          footer: { text: "bounty" },
        },
      ],
    };
    expect(embedMessageSchema.parse(message)).toEqual(message);
  });
  it("rejects unsupported message properties instead of an inaccurate preview", () => {
    expect(
      embedMessageSchema.safeParse({ embeds: [{ title: "Hi" }], components: [{ type: 1 }] })
        .success,
    ).toBe(false);
  });
  it("does not accept a supplied author identity", () => {
    const parsed = publishEmbedSchema.parse({
      title: "Welcome",
      description: "",
      category: "Welcome",
      message: { embeds: [{ title: "Hi" }] },
      author_id: "someone-else",
    });
    expect(parsed).not.toHaveProperty("author_id");
  });
  it("only permits the original author to delete their embed", () => {
    expect(ownsEmbed("hesis-id", "other-id")).toBe(false);
    expect(ownsEmbed("hesis-id", "hesis-id")).toBe(true);
  });
  it("rejects unsafe image URLs", () => {
    expect(
      embedMessageSchema.safeParse({ embeds: [{ image: { url: "javascript:alert(1)" } }] }).success,
    ).toBe(false);
  });
});
