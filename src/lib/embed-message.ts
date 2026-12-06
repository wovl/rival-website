import { z } from "zod";

const mediaUrl = z
  .string()
  .url()
  .refine((v) => new URL(v).protocol === "https:", "Use an HTTPS URL");
const media = z.object({ url: mediaUrl });
export const embedMessageSchema = z
  .object({
    content: z.string().max(2000).optional(),
    embeds: z
      .array(
        z
          .object({
            title: z.string().max(256).optional(),
            url: mediaUrl.optional(),
            description: z.string().max(4096).optional(),
            color: z.number().int().min(0).max(16777215).optional(),
            author: z
              .object({
                name: z.string().max(256),
                icon_url: mediaUrl.optional(),
                url: mediaUrl.optional(),
              })
              .optional(),
            thumbnail: media.optional(),
            image: media.optional(),
            fields: z
              .array(
                z.object({
                  name: z.string().max(256),
                  value: z.string().max(1024),
                  inline: z.boolean().optional(),
                }),
              )
              .max(25)
              .optional(),
            footer: z
              .object({ text: z.string().max(2048), icon_url: mediaUrl.optional() })
              .optional(),
            timestamp: z.string().datetime().optional(),
          })
          .strict(),
      )
      .min(1)
      .max(10),
  })
  .strict()
  .refine(
    (message) =>
      message.embeds.reduce(
        (total, embed) =>
          total +
          (embed.title?.length ?? 0) +
          (embed.description?.length ?? 0) +
          (embed.author?.name.length ?? 0) +
          (embed.footer?.text.length ?? 0) +
          (embed.fields?.reduce((n, field) => n + field.name.length + field.value.length, 0) ?? 0),
        0,
      ) <= 6000,
    "Discord embeds must total at most 6,000 characters",
  );

export type EmbedMessage = z.infer<typeof embedMessageSchema>;
export const EMBED_CATEGORIES = ["Welcome", "Boost", "Tickets", "Announcements", "Other"] as const;
export const publishEmbedSchema = z.object({
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300),
  category: z.enum(EMBED_CATEGORIES),
  message: embedMessageSchema,
});
export function ownsEmbed(authorId: string, userId: string) {
  return authorId === userId;
}
