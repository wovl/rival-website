import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

// The servers rival is in, with each one's name and icon as they are now (listGuilds in
// discord.functions.ts: every page of Discord's list, shared with the rest of the site and at most half
// a minute old). A login only knows a server's name and icon as they were when it was made, so the
// dashboard kept showing an old logo until the next login; where rival is in the server, its live ones
// are used instead. The last good answer is kept for when Discord doesn't answer.
type Live = { name: string; icon: string | null };
let botGuilds: Map<string, Live> = new Map();

export const getSession = createServerFn({ method: "GET" }).handler(async () => {
  const { readCookie, verify, tagOf } = await import("./session.server");
  const req = getRequest();
  const s = await verify<import("./session.server").Session>(readCookie(req, "session"));
  if (!s) return null;
  const token = process.env["DISCORD_BOT_TOKEN"];
  const bot = (path: string) => fetch(`https://discord.com/api/v10${path}`, { headers: { Authorization: `Bot ${token}` } }).catch(() => null);
  // Badges: a login stores the account's public flags and Nitro type. A login from before that has
  // neither, so the bot looks the account up: public flags, and Nitro told from an animated avatar or a banner.
  let flags = s.user.flags;
  let nitro = (s.user.premium ?? 0) > 0;
  const lists = await import("./discord.functions");
  let [live, userRes] = await Promise.all([
    lists.listGuilds().catch(() => null),
    flags === undefined || s.user.tag === undefined ? bot(`/users/${s.user.id}`) : null,
  ]);
  // The server tag beside the name (primary_guild): kept at login since 2026-12-03; an older login looks it up with the bot.
  let tag = s.user.tag ?? null;
  // Just back from adding rival to a server (the "added" cookie, set by the login callback for five
  // minutes): if the list doesn't have that server yet, it is older than the adding, so ask Discord again.
  const added = readCookie(req, "added") ?? "";
  if (/^\d{17,20}$/.test(added) && live && !live.some((g) => g.id === added)) live = await lists.listGuilds(true).catch(() => live);
  if (live?.length) botGuilds = new Map(live.map((g) => [g.id, { name: g.name, icon: g.icon ?? null }]));
  try {
    if (userRes?.ok) {
      const found = (await userRes.json()) as { public_flags?: number; avatar?: string | null; banner?: string | null; primary_guild?: Parameters<typeof tagOf>[0]["primary_guild"] };
      if (s.user.tag === undefined) tag = tagOf(found);
      if (flags === undefined) {
        flags = found.public_flags ?? 0;
        nitro = Boolean(found.banner || found.avatar?.startsWith("a_"));
      }
    }
  } catch {
    /* ignore */
  }
  // Servers whose owner let one of this person's roles into the dashboard (customise dashboard in the bot).
  const { staffGuilds } = await import("./staff-guilds.server");
  const staff = (await staffGuilds({ id: s.user.id, name: s.user.username }).catch(() => [])).filter((g) => !s.guilds.some((mine) => mine.id === g.id));
  return {
    user: { id: s.user.id, username: s.user.username, global_name: s.user.global_name, avatar: s.user.avatar, flags: flags ?? 0, nitro, tag },
    guilds: [
      ...s.guilds.map((g) => {
        const now = botGuilds.get(g.id);
        return now ? { ...g, name: now.name || g.name, icon: now.icon, hasBot: true, staff: false } : { ...g, hasBot: false, staff: false };
      }),
      ...staff.map((g) => ({ ...g, owner: false, hasBot: true, staff: true })),
    ],
  };
});
