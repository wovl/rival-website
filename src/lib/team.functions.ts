import { createServerFn } from "@tanstack/react-start";
import { STAFF, type StaffRole } from "./team";

/** One person in the dashboard's member list. Everything here is public: a Discord profile anyone can see. */
export type TeamProfile = {
  key: string;
  id: string | null;
  name: string;
  username: string | null;
  role: StaffRole;
  avatar: string | null;
  banner: string | null;
  /** The profile's accent colour as a hex string, when the person has no banner picture. */
  accent: string | null;
  href: string | null;
};

type DiscordUser = { id: string; username: string; global_name?: string | null; avatar?: string | null; banner?: string | null; accent_color?: number | null };

const CDN = "https://cdn.discordapp.com";
const picture = (kind: "avatars" | "banners", id: string, hash: string, size: number) => `${CDN}/${kind}/${id}/${hash}.${hash.startsWith("a_") ? "gif" : "png"}?size=${size}`;
/** Discord's own stand-in picture for an account that has not set one. */
const defaultAvatar = (id: string) => `${CDN}/embed/avatars/${Number((BigInt(id) >> BigInt(22)) % BigInt(6))}.png`;

let cache: { at: number; ttl: number; data: TeamProfile[] } | null = null;

/**
 * The rival team with live Discord profiles. Looked up with the bot token on the server (never in
 * the browser) and kept for ten minutes; a lookup that failed is tried again after one.
 */
export const getTeam = createServerFn({ method: "GET" }).handler(async (): Promise<TeamProfile[]> => {
  if (cache && Date.now() - cache.at < cache.ttl) return cache.data;
  const token = process.env["DISCORD_BOT_TOKEN"];
  let missed = false;
  const data = await Promise.all(STAFF.map(async (member, index): Promise<TeamProfile> => {
    let user: DiscordUser | null = null;
    if (member.id && token) {
      try {
        const res = await fetch(`https://discord.com/api/v10/users/${member.id}`, { headers: { Authorization: `Bot ${token}` } });
        if (res.ok) user = (await res.json()) as DiscordUser;
        else missed = true;
      } catch {
        missed = true;
      }
    }
    return {
      key: member.id ?? `${member.role}-${index}`,
      id: member.id ?? null,
      name: user?.global_name || user?.username || member.name,
      username: user?.username ?? member.username ?? null,
      role: member.role,
      avatar: user ? (user.avatar ? picture("avatars", user.id, user.avatar, 128) : defaultAvatar(user.id)) : member.img ?? null,
      banner: user?.banner ? picture("banners", user.id, user.banner, 480) : null,
      accent: typeof user?.accent_color === "number" ? `#${user.accent_color.toString(16).padStart(6, "0")}` : null,
      href: member.href ?? null,
    };
  }));
  cache = { at: Date.now(), ttl: missed ? 60_000 : 10 * 60_000, data };
  return data;
});
