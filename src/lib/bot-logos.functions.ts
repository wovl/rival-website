// The other bots' pictures on the comparison pages (hesis, 21:43 on 2026-11-24: "add the bots logos to the
// comparisons", after guns.lol's, where each product's logo sits beside its name). Each picture is the one
// that bot shows on Discord itself, read live from Discord on this site's server with the bot token, so it is
// always their current one and nothing of theirs is copied into this repository. Where it comes from is in
// data/compare.ts (`logo`): a bot account found through the invite link on that bot's own site, or the
// official support server its site links to. The name Discord gives back must contain the bot's name, or no
// picture is shown, so a wrong ID can never put someone else's picture beside a bot's name.
// Shown only to identify each bot; the small print under every comparison says the names and logos are
// their owners' and that rival is not affiliated with any of them.
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { RIVALS } from "@/data/compare";

const API = "https://discord.com/api/v10";
const CDN = "https://cdn.discordapp.com";

let cache: { at: number; ttl: number; data: Record<string, string | null> } | null = null;

async function lookup(token: string, logo: NonNullable<(typeof RIVALS)[number]["logo"]>, name: string): Promise<string | null> {
  const headers = { Authorization: `Bot ${token}` };
  const fits = (found: string | null | undefined) => Boolean(found && found.toLowerCase().includes(name.toLowerCase()));
  if (logo.kind === "bot") {
    const res = await fetch(`${API}/users/${logo.id}`, { headers, signal: AbortSignal.timeout(5_000) });
    if (!res.ok) throw new Error(`Discord ${res.status}`);
    const user = (await res.json()) as { id: string; username: string; global_name?: string | null; avatar?: string | null; bot?: boolean };
    if (!user.bot || !(fits(user.username) || fits(user.global_name)) || !user.avatar) return null;
    return `${CDN}/avatars/${user.id}/${user.avatar}.png?size=128`;
  }
  const res = await fetch(`${API}/guilds/${logo.id}/preview`, { headers, signal: AbortSignal.timeout(5_000) });
  if (!res.ok) throw new Error(`Discord ${res.status}`);
  const guild = (await res.json()) as { id: string; name: string; icon?: string | null };
  if (!fits(guild.name) || !guild.icon) return null;
  return `${CDN}/icons/${guild.id}/${guild.icon}.png?size=128`;
}

/** { [slug]: picture address or null }. Kept six hours; a lookup that failed is tried again after five minutes. */
export const getBotLogos = createServerFn({ method: "GET" }).handler(async (): Promise<Record<string, string | null>> => {
  if (cache && Date.now() - cache.at < cache.ttl) return cache.data;
  const token = process.env["DISCORD_BOT_TOKEN"];
  const data: Record<string, string | null> = {};
  let missed = !token;
  await Promise.all(RIVALS.map(async (r) => {
    data[r.slug] = null;
    if (!token || !r.logo) return;
    try {
      data[r.slug] = await lookup(token, r.logo, r.name);
    } catch {
      missed = true;
      data[r.slug] = cache?.data[r.slug] ?? null;
    }
  }));
  cache = { at: Date.now(), ttl: missed ? 5 * 60_000 : 6 * 3_600_000, data };
  return data;
});

export const botLogosQuery = queryOptions({ queryKey: ["bot-logos"], queryFn: () => getBotLogos(), staleTime: 30 * 60_000 });
