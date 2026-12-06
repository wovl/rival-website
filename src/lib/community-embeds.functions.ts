import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { publishEmbedSchema, ownsEmbed, type EmbedMessage } from "./embed-message";

export type CommunityEmbed = {
  id: string;
  title: string;
  description: string;
  category: string;
  message: EmbedMessage;
  author_id: string;
  author_name: string;
  author_username: string;
  author_avatar: string;
  created_at: string;
};

export const listEmbeds = createServerFn({ method: "GET" }).handler(
  async (): Promise<CommunityEmbed[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("discover_embeds")
      .select(
        "id,title,description,category,message,author_id,author_name,author_username,author_avatar,created_at",
      )
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) throw new Error("Embed listings couldn't load. Please try again.");
    return data as CommunityEmbed[];
  },
);

async function currentUser() {
  const { verify, readCookie } = await import("./session.server");
  const session = await verify<import("./session.server").Session>(
    readCookie(getRequest(), "session"),
  );
  if (!session) throw new Error("Sign in with Discord to share an embed.");
  return session.user;
}

export const publishEmbed = createServerFn({ method: "POST" })
  .inputValidator((data) => publishEmbedSchema.parse(data))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const user = await currentUser();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // One person can share a few embeds an hour and keep a few dozen up, so the gallery can't be flooded.
    const [{ count: lately }, { count: total }] = await Promise.all([
      supabaseAdmin.from("discover_embeds").select("id", { count: "exact", head: true }).eq("author_id", user.id).gte("created_at", new Date(Date.now() - 3600_000).toISOString()),
      supabaseAdmin.from("discover_embeds").select("id", { count: "exact", head: true }).eq("author_id", user.id),
    ]);
    if ((lately ?? 0) >= 5) throw new Error("You've shared a few embeds just now. Try again in an hour.");
    if ((total ?? 0) >= 40) throw new Error("You have 40 embeds shared already. Remove one to share another.");
    const token = process.env["DISCORD_BOT_TOKEN"];
    if (!token) throw new Error("Discord is unavailable right now.");
    const response = await fetch(`https://discord.com/api/v10/users/${user.id}`, {
      headers: { Authorization: `Bot ${token}` },
    });
    if (!response.ok) throw new Error("Couldn't verify your Discord profile. Try again later.");
    const profile = (await response.json()) as {
      id: string;
      username: string;
      global_name: string | null;
      avatar: string | null;
    };
    const avatar = profile.avatar
      ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.${profile.avatar.startsWith("a_") ? "gif" : "png"}?size=128`
      : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(profile.id) >> 22n) % 6n)}.png`;
    const { error } = await supabaseAdmin
      .from("discover_embeds")
      .insert({
        ...data,
        author_id: profile.id,
        author_name: profile.global_name || profile.username,
        author_username: profile.username,
        author_avatar: avatar,
      });
    if (error) throw new Error("Couldn't publish your embed. Please try again.");
    return { ok: true };
  });

export const deleteEmbed = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const user = await currentUser();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("discover_embeds")
      .select("author_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!row || !ownsEmbed(row.author_id, user.id))
      throw new Error("You can only remove your own embeds.");
    const { error } = await supabaseAdmin
      .from("discover_embeds")
      .delete()
      .eq("id", data.id)
      .eq("author_id", user.id);
    if (error) throw new Error("Couldn't remove the embed.");
    return { ok: true };
  });
