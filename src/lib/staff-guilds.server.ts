// Servers where the owner let one of this person's roles into the dashboard (the bot's `customise dashboard`,
// hesis 2026-12-03). The login cookie only knows servers where Discord says the person has Manage Server, so
// these come from the bot: its GET /api/guilds, signed for the person, marks them `staff: true`. Kept a minute
// per person. The bot still checks the role on every request it gets for that server.
/** icon is Discord's icon hash, like the login's server list. */
type StaffGuild = { id: string; name: string; icon: string | null };
const cache = new Map<string, { at: number; list: StaffGuild[] }>();

export async function staffGuilds(user: { id: string; name: string }): Promise<StaffGuild[]> {
  const hit = cache.get(user.id);
  if (hit && Date.now() - hit.at < 60_000) return hit.list;
  const [{ botBase }, { secret }, { botHeaders }] = await Promise.all([import("./bot-base.server"), import("./secrets.server"), import("./bot-sign.server")]);
  const base = (await botBase())?.replace(/\/+$/, "");
  const key = await secret("BOT_API_SECRET");
  if (!base || !key) return hit?.list ?? [];
  try {
    const to = new URL(base + "/api/guilds");
    const res = await fetch(to, { headers: await botHeaders(key, { user: user.id, name: user.name, method: "GET", target: to.pathname, body: null }), signal: AbortSignal.timeout(5_000) });
    if (!res.ok) return hit?.list ?? [];
    const body = (await res.json()) as { guilds?: { id?: unknown; name?: unknown; icon?: unknown; staff?: unknown }[] };
    const list = (body.guilds ?? [])
      .filter((g) => g.staff === true && typeof g.id === "string" && /^\d{17,20}$/.test(g.id))
      .slice(0, 50)
      .map((g) => ({ id: g.id as string, name: String(g.name ?? "").slice(0, 100), icon: typeof g.icon === "string" ? (/\/icons\/\d{17,20}\/([a-z0-9_]+)\./i.exec(g.icon)?.[1] ?? null) : null }));
    if (cache.size > 2000) cache.clear();
    cache.set(user.id, { at: Date.now(), list });
    return list;
  } catch {
    return hit?.list ?? [];
  }
}

export async function isStaffGuild(user: { id: string; name: string }, guildId: string) {
  return (await staffGuilds(user)).some((g) => g.id === guildId);
}
