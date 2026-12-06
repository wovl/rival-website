import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { canManageGuild } from "./guild-access";

export const getGuildOverview = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ id: z.string().regex(/^\d{17,20}$/) }).parse(data))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { readCookie, verify } = await import("./session.server");
    const session = await verify<import("./session.server").Session>(readCookie(getRequest(), "session"));
    if (!session) throw new Error("Sign in with an account that manages this server.");
    // A role the owner let into the dashboard counts too (customise dashboard; the bot is asked, not the login).
    const { isStaffGuild } = await import("./staff-guilds.server");
    const staff = !session.guilds.some((guild) => guild.id === data.id) && (await isStaffGuild({ id: session.user.id, name: session.user.username }, data.id));
    if (!staff && !session.guilds.some((guild) => guild.id === data.id)) throw new Error("Sign in with an account that manages this server.");
    // Each call asks Discord four things with the bot's token; one person gets a sensible number a minute.
    const { slowDown } = await import("./security.server");
    slowDown(`overview:${session.user.id}`, 40, 60_000);
    const token = process.env["DISCORD_BOT_TOKEN"];
    if (!token) throw new Error("Server details are unavailable.");
    const read = async (path: string) => {
      const response = await fetch(`https://discord.com/api/v10${path}`, { headers: { Authorization: `Bot ${token}` } });
      if (!response.ok) throw new Error("Discord could not load this server. Check that rival is installed and your access is current.");
      return response.json();
    };
    const [guild, roles, member] = await Promise.all([
      read(`/guilds/${data.id}?with_counts=true`) as Promise<{ id: string; name: string; icon: string | null; owner_id: string; approximate_member_count: number; approximate_presence_count: number; description: string | null; banner: string | null; splash: string | null; premium_tier: number; premium_subscription_count?: number }>,
      read(`/guilds/${data.id}/roles`) as Promise<{ id: string; name: string; permissions: string }[]>,
      read(`/guilds/${data.id}/members/${session.user.id}`) as Promise<{ roles: string[]; premium_since?: string | null }>,
    ]);
    if (!staff && !canManageGuild(guild.owner_id, session.user.id, [data.id, ...member.roles], roles)) throw new Error("You no longer have permission to manage this server.");
    const channels = await read(`/guilds/${data.id}/channels`) as { id: string; name: string; type: number; parent_id?: string | null; position?: number }[];
    return { id: guild.id, name: guild.name, icon: guild.icon, members: guild.approximate_member_count, online: guild.approximate_presence_count, description: guild.description, banner: guild.banner, splash: guild.splash, boostTier: guild.premium_tier, boosts: guild.premium_subscription_count ?? 0, boostingSince: member.premium_since ?? null, ownerId: guild.owner_id,
      // parent and position let "My server" lay the channels out the way Discord does.
      channels: channels.map(({ id, name, type, parent_id, position }) => ({ id, name, type, parent: parent_id ?? null, position: position ?? 0 })), roles: roles.filter((role) => role.name !== "@everyone").map(({ id, name }) => ({ id, name })) };
  });