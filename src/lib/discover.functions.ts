import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { canManageGuild } from "./guild-access";

export type Listing = {
  guild_id: string; name: string; icon: string | null; banner: string | null;
  tags: string[]; description: string; invite_url: string | null; members: number; created_at: string;
  /** True when the server's owner listed it (description, tags and invite are theirs); false for a server rival is simply in. */
  listed: boolean;
};

async function publicClient() {
  // Listings are read server-side only; direct public table access is revoked.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const COLS = "guild_id, name, icon, banner, description, invite_url, members, created_at, tags";

/**
 * A listing keeps the name and pictures from the day it was added, and Discord stops serving a picture once the server
 * changes it (hesis, 02:56 on 2026-11-28: the rival server's card showed two broken pictures). So the live name, icon,
 * banner and member count from the bot's own server list (listGuilds, at most half a minute old) are laid over each
 * listing whose server rival is still in; a server rival has left keeps what was stored.
 */
async function freshen(rows: Omit<Listing, "listed">[]): Promise<Listing[]> {
  if (!rows.length) return [];
  const { listGuilds } = await import("./discord.functions");
  const live = new Map((await listGuilds().catch(() => [])).map((g) => [g.id, g]));
  return rows.map((row) => {
    const g = live.get(row.guild_id);
    if (!g) return { ...row, listed: true };
    return { ...row, listed: true, name: g.name || row.name, icon: pic("icons", g.id, g.icon), banner: g.banner !== undefined ? pic("banners", g.id, g.banner) : row.banner, members: g.approximate_member_count ?? row.members };
  });
}

const pic = (kind: string, id: string, hash: string | null | undefined) => (hash ? `https://cdn.discordapp.com/${kind}/${id}/${hash}.png?size=512` : null);

/**
 * Every server rival is in (hesis, 2026-12-04: "Instead of people listing servers make discovery have every single
 * server bounty is in. All of them"; asked about private servers, he chose to show them too and take that risk himself).
 * A server its owner listed keeps their description, tags and invite. Every other one gets Discord's own name, pictures
 * and member count, and a join link only when the server made one public itself (its vanity address or its widget
 * invite: joinLinks); rival never makes an invite for it. Its created_at is empty, so "Recently listed" puts it after
 * the owner listings.
 */
async function everyServer(stored: Omit<Listing, "listed">[]): Promise<Listing[]> {
  const { listGuilds, joinLinks } = await import("./discord.functions");
  const guilds = await listGuilds().catch(() => []);
  const listed = await freshen(stored);
  const have = new Set(listed.map((l) => l.guild_id));
  const rest = guilds.filter((g) => !have.has(g.id));
  const joins = await joinLinks(rest.map((g) => g.id)).catch(() => new Map<string, string | null>());
  return [
    ...listed,
    ...rest.map((g): Listing => ({
      guild_id: g.id, name: g.name, icon: pic("icons", g.id, g.icon), banner: pic("banners", g.id, g.banner),
      tags: [], description: "", invite_url: joins.get(g.id) ?? null, members: g.approximate_member_count ?? 0, created_at: "", listed: false,
    })),
  ];
}

export const listServers = createServerFn({ method: "GET" }).handler(async (): Promise<Listing[]> => {
  const sb = await publicClient();
  const { data, error } = await sb.from("discover_servers").select(COLS).order("members", { ascending: false }).limit(500);
  // The owner listings failing to load no longer empties the page: every server rival is in still shows.
  if (error) console.error(error);
  const all = await everyServer((data ?? []) as Omit<Listing, "listed">[]);
  return all.sort((a, b) => b.members - a.members);
});

export const getServer = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().regex(/^\d{17,20}$/) }).parse(d))
  .handler(async ({ data }): Promise<Listing | null> => {
    const sb = await publicClient();
    const { data: row } = await sb.from("discover_servers").select(COLS).eq("guild_id", data.id).maybeSingle();
    if (row) return (await freshen([row as Omit<Listing, "listed">]))[0]!;
    // Not listed by its owner: shown if rival is in it.
    const { listGuilds, joinLinks } = await import("./discord.functions");
    const g = (await listGuilds().catch(() => [])).find((x) => x.id === data.id);
    if (!g) return null;
    const join = (await joinLinks([g.id]).catch(() => new Map<string, string | null>())).get(g.id) ?? null;
    return { guild_id: g.id, name: g.name, icon: pic("icons", g.id, g.icon), banner: pic("banners", g.id, g.banner), tags: [], description: "", invite_url: join, members: g.approximate_member_count ?? 0, created_at: "", listed: false };
  });

/** Verifies the signed Discord session and live manage permission, returns guild info. */
async function authorize(guildId: string) {
  const { readCookie, verify } = await import("./session.server");
  const session = await verify<import("./session.server").Session>(readCookie(getRequest(), "session"));
  if (!session || !session.guilds.some((g) => g.id === guildId)) throw new Error("Log in with an account that manages this server.");
  const { slowDown } = await import("./security.server");
  slowDown(`listing:${session.user.id}`, 12, 60_000);
  const token = process.env["DISCORD_BOT_TOKEN"];
  const read = async (path: string) => {
    const r = await fetch(`https://discord.com/api/v10${path}`, { headers: { Authorization: `Bot ${token}` } });
    if (!r.ok) throw new Error("rival needs to be in this server before you can list it.");
    return r.json();
  };
  const [guild, roles, member] = await Promise.all([
    read(`/guilds/${guildId}?with_counts=true`) as Promise<{ id: string; name: string; icon: string | null; banner: string | null; splash: string | null; owner_id: string; approximate_member_count: number; description: string | null }>,
    read(`/guilds/${guildId}/roles`) as Promise<{ id: string; permissions: string }[]>,
    read(`/guilds/${guildId}/members/${session.user.id}`) as Promise<{ roles: string[] }>,
  ]);
  if (!canManageGuild(guild.owner_id, session.user.id, [guildId, ...member.roles], roles)) throw new Error("You need Manage Server to list this server.");
  return { session, guild };
}

export const addServer = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({
      id: z.string().regex(/^\d{17,20}$/),
      description: z.string().trim().max(300),
      tags: z.array(z.string().trim().min(1).max(24).regex(/^[a-z0-9-]+$/)).max(5).default([]),
      invite: z.string().trim().regex(/^(https?:\/\/)?(discord\.gg|discord\.com\/invite)\/[A-Za-z0-9-]{2,32}$/, "Use a discord.gg invite link"),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { session, guild } = await authorize(data.id);
    const cdn = (kind: string, hash: string | null) => (hash ? `https://cdn.discordapp.com/${kind}/${guild.id}/${hash}.png?size=512` : null);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("discover_servers").upsert({
      guild_id: guild.id, name: guild.name, icon: cdn("icons", guild.icon),
      banner: cdn("banners", guild.banner) ?? cdn("splashes", guild.splash),
      description: data.description || guild.description || "",
      tags: [...new Set(data.tags)],
      invite_url: data.invite.startsWith("http") ? data.invite : `https://${data.invite}`,
      members: guild.approximate_member_count, added_by: session.user.id,
    });
    if (error) { console.error(error); throw new Error("Couldn't save your listing. Try again."); }
    return { ok: true };
  });

export const removeServer = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().regex(/^\d{17,20}$/) }).parse(d))
  .handler(async ({ data }) => {
    await authorize(data.id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("discover_servers").delete().eq("guild_id", data.id);
    return { ok: true };
  });
