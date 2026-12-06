import commandsCatalog from "@/data/commands.json";
import { createServerFn } from "@tanstack/react-start";

const API = "https://discord.com/api/v10";

export type BotGuild = {
  id: string;
  name: string;
  icon: string | null;
  banner?: string | null;
  approximate_member_count?: number;
  approximate_presence_count?: number;
  features?: string[];
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * One call to Discord as the bot. When Discord says "rate limited" (429) it says how long to wait,
 * usually under a second: the call waits that long, plus a little at random so servers told the same
 * time don't all ask again at once, and tries again, up to four times. A wait over three seconds is
 * not waited for. (Before 2026-11-26 a 429 was given up on at once, and the homepage's servers and
 * reviews came up empty until a refresh.)
 */
async function bot(path: string) {
  const token = process.env["DISCORD_BOT_TOKEN"];
  if (!token) throw new Error("DISCORD_BOT_TOKEN is not configured");
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bot ${token}` } });
    if (res.status === 429 && attempt < 4) {
      const body = (await res.json().catch(() => null)) as { retry_after?: unknown } | null;
      const after = Number(body?.retry_after ?? res.headers.get("retry-after") ?? 1);
      if (Number.isFinite(after) && after <= 3) {
        await sleep(Math.max(0.1, after) * 1000 + 60 + Math.random() * 280);
        continue;
      }
      throw new Error(`Discord 429: wait ${after}s`);
    }
    if (!res.ok) throw new Error(`Discord ${res.status}: ${await res.text()}`);
    return res.json();
  }
}

const PAGES = 25; // 200 a page, so up to 5,000 servers counted one by one

async function allGuilds(): Promise<BotGuild[]> {
  const out: BotGuild[] = [];
  let after = "0";
  for (let i = 0; i < PAGES; i++) {
    const page: BotGuild[] = await bot(`/users/@me/guilds?with_counts=true&limit=200&after=${after}`);
    out.push(...page);
    // Only an empty page means the end: Discord can send a full page short (199 of 200) when a server on it is
    // briefly unavailable, and stopping there left the site at 199 servers with rival in 220 (hesis, 2026-12-03).
    if (!page.length) break;
    const last = page.at(-1);
    if (!last) break;
    after = last.id;
  }
  return out;
}

let guildCache: { at: number; data: BotGuild[] } | null = null;

/* ------------------------------------------------------------------ a way into the servers shown on the homepage */

/**
 * The link to join a server shown in the homepage's row (hesis, 21:43 on 2026-11-26: "make the server conveyer
 * joinable servers, clickable"). Only a link the server has made public itself is ever used, looked for in this order:
 *   1. its own address (the vanity link, discord.gg/<name>), which Discord gives the bot with the server;
 *   2. the invite it put on its own widget (Server Settings, Widget), which Discord hands to anyone who asks;
 *   3. the invite its owner gave rival's own Discover page.
 * Each is checked with Discord first and only used if it leads to that very server. rival never makes an invite to put here: being in a server is not permission to publish a way into it. A server
 * with none of the three has no link (null) and is shown as before. Throws when Discord can't be asked about the
 * server at all, so "not known yet" is never kept as "has none".
 */
const INVITE_CODE = /^[A-Za-z0-9-]{2,32}$/;
const inviteCode = (url: unknown) => (typeof url === "string" ? /^https?:\/\/(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/([A-Za-z0-9-]{2,32})\/?$/.exec(url.trim())?.[1] ?? null : null);
/** Whether Discord says this invite code leads to this server. Throws when Discord can't be asked, so a doubt is never kept as a no. */
async function leadsTo(code: string, id: string): Promise<boolean> {
  try {
    const invite = (await bot(`/invites/${code}`)) as { guild?: { id?: string } };
    return invite.guild?.id === id;
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("Discord 404")) return false;
    throw e;
  }
}
async function joinLink(id: string, listed: string | null): Promise<string | null> {
  const guild = (await bot(`/guilds/${id}`)) as { vanity_url_code?: string | null };
  // The widget answers 403 when the server has it switched off, which is most servers.
  const widget = (await fetch(`${API}/guilds/${id}/widget.json`, { signal: AbortSignal.timeout(4000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null)) as { instant_invite?: string | null } | null;
  const codes = [
    typeof guild.vanity_url_code === "string" && INVITE_CODE.test(guild.vanity_url_code) ? guild.vanity_url_code : null,
    inviteCode(widget?.instant_invite),
    inviteCode(listed),
  ].filter((c): c is string => Boolean(c));
  // Whichever it is, it is only used once Discord itself says the code leads to this server: nothing here is taken on
  // trust (the first live run gave one server a code longer than any address Discord lets a server choose).
  for (const code of new Set(codes)) if (await leadsTo(code, id)) return `https://discord.gg/${code}`;
  return null;
}

/** The invites owners gave the Discover page, for these servers. Empty when the listings can't be read. */
async function listedInvites(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("discover_servers").select("guild_id, invite_url").in("guild_id", ids);
    for (const row of (data ?? []) as { guild_id: string; invite_url: string | null }[]) if (row.invite_url) out.set(row.guild_id, row.invite_url);
  } catch { /* no listings: the other two ways still stand */ }
  return out;
}

const JOIN_KEPT = 30 * 60_000;
const joinCache = new Map<string, { at: number; url: string | null }>();
let joinAsk: Promise<void> | null = null;
/**
 * The join links for these servers, each looked up at most every half hour (a server's own address rarely changes).
 * Looking them up never holds the page for long: the very first time it is waited for up to a second and a half, so
 * the page usually goes out with its links; after that the links already known are given while new ones are read.
 */
export async function joinLinks(ids: string[]): Promise<Map<string, string | null>> {
  const now = Date.now();
  const due = ids.filter((id) => { const had = joinCache.get(id); return !had || now - had.at > JOIN_KEPT; });
  if (due.length && !joinAsk) {
    joinAsk = (async () => {
      const listed = await listedInvites(due);
      // A few at a time, to stay well inside Discord's limits.
      for (let i = 0; i < due.length; i += 4) {
        await Promise.all(due.slice(i, i + 4).map(async (id) => {
          try { joinCache.set(id, { at: Date.now(), url: await joinLink(id, listed.get(id) ?? null) }); }
          // Discord didn't answer for this one: what was known stays, and it is asked again in a minute.
          catch { joinCache.set(id, { at: Date.now() - JOIN_KEPT + 60_000, url: joinCache.get(id)?.url ?? null }); }
        }));
      }
    })().finally(() => { joinAsk = null; });
  }
  if (joinAsk && ids.some((id) => !joinCache.has(id))) await Promise.race([joinAsk, sleep(1500)]);
  return new Map(ids.map((id) => [id, joinCache.get(id)?.url ?? null]));
}
let guildAsk: Promise<BotGuild[]> | null = null;

/**
 * Every server rival is in, straight from Discord, at most half a minute old (`fresh` asks again now:
 * used just after someone adds rival to a server). Callers at the same moment share one request (the
 * homepage, the reviews and the login all want it as a page opens, and Discord limits how often it can
 * be asked). If Discord doesn't answer, the last list is given again rather than nothing, so one failed
 * request can't make every server look like rival left it. Server-side only.
 */
export async function listGuilds(fresh = false): Promise<BotGuild[]> {
  if (!fresh && guildCache && Date.now() - guildCache.at < 30_000) return guildCache.data;
  guildAsk ??= allGuilds()
    .then((data) => { guildCache = { at: Date.now(), data }; return data; })
    .finally(() => { guildAsk = null; });
  try {
    return await guildAsk;
  } catch (error) {
    if (guildCache) return guildCache.data;
    throw error;
  }
}

let cache: { at: number; data: Stats } | null = null;

export type Stats = {
  servers: number | null;
  users: number | null;
  commands: number;
  /**
   * The biggest servers rival is in. `banner` is Discord's banner hash (null without one), `online` its count of members
   * online now (null if Discord left it out), `join` a link to join it that the server made public itself (null without one: see joinLink).
   */
  top: { id: string; name: string; icon: string | null; banner: string | null; members: number; online: number | null; boosted: boolean; community: boolean; discoverable: boolean; join: string | null }[];
  shards: { id: number; servers: number; users: number; latency: number; ok: boolean }[];
  checkedAt: number;
};

let statsAsk: Promise<Stats> | null = null;

/** The counts, at most half a minute old. Server-side only; the pages use getStats, the public API (/api/public/stats) this. */
export async function readStats(): Promise<Stats> {
  if (cache && Date.now() - cache.at < 30_000) return cache.data;
  // Callers at the same moment share one count.
  statsAsk ??= countStats().finally(() => { statsAsk = null; });
  return statsAsk;
}

export const getStats = createServerFn({ method: "GET" }).handler(async (): Promise<Stats> => readStats());

/**
 * Counts everything for getStats. When Discord can't be reached, the last good count is given again
 * (its checkedAt says how old it is); only with none at all does the page get the empty answer, which
 * it asks again for within seconds (index.tsx).
 */
async function countStats(): Promise<Stats> {
  const commands = commandsCatalog.length;
  try {
    const t0 = Date.now();
    const gw = await bot("/gateway/bot").catch(() => ({ shards: 1 }));
    const latency = Date.now() - t0;
    // The application's own count is only needed past 5,000 servers, so its failing doesn't sink the rest.
    const [app, guilds] = await Promise.all([bot("/applications/@me").catch(() => ({})) as Promise<{ approximate_guild_count?: number }>, listGuilds()]);
    // The bot's own count (its GET /api/public/stats/live: client.guilds.cache, exact and current) wins whenever it
    // answers; the list from Discord above is the fallback and still gives the servers shown on the homepage.
    const own = await (async () => {
      try {
        const { botBase } = await import("./bot-base.server");
        const base = await botBase();
        if (!base) return null;
        const res = await fetch(`${base.replace(/\/+$/, "")}/api/public/stats/live`, { signal: AbortSignal.timeout(3_500) });
        const j = res.ok ? ((await res.json()) as { servers?: unknown; members?: unknown }) : null;
        const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : null);
        return j ? { servers: n(j.servers), members: n(j.members) } : null;
      } catch {
        return null;
      }
    })();
    const shardCount = Math.max(1, Number(gw.shards) || 1);
    const shards = Array.from({ length: shardCount }, (_, id) => ({ id, servers: 0, users: 0, latency, ok: true }));
    let users = 0;
    for (const g of guilds) {
      const sid = Number((BigInt(g.id) >> 22n) % BigInt(shardCount));
      const m = g.approximate_member_count ?? 0;
      const shard = shards[sid];
      if (shard) { shard.servers++; shard.users += m; }
      users += m;
    }
    const biggest = guilds
      .filter((g) => g.icon)
      .sort((a, b) => (b.approximate_member_count ?? 0) - (a.approximate_member_count ?? 0))
      .slice(0, 14);
    const joins = await joinLinks(biggest.map((g) => g.id)).catch(() => new Map<string, string | null>());
    const top = biggest
      .map((g) => {
        const f = g.features ?? [];
        return {
          id: g.id, name: g.name, icon: g.icon, banner: g.banner ?? null, members: g.approximate_member_count ?? 0,
          online: typeof g.approximate_presence_count === "number" ? g.approximate_presence_count : null,
          boosted: f.some((x) => ["ANIMATED_ICON", "BANNER", "INVITE_SPLASH", "VANITY_URL", "ANIMATED_BANNER"].includes(x)),
          community: f.includes("COMMUNITY"),
          discoverable: f.includes("DISCOVERABLE"),
          join: joins.get(g.id) ?? null,
        };
      });
    const data: Stats = {
      // The real list, not the application's approximate_guild_count: Discord only refreshes that
      // about once a day, so it lagged behind (the hero said 177 with rival in 183). It's only used
      // if the list ran past the pages counted above.
      servers: own?.servers ?? (guilds.length < PAGES * 200 ? guilds.length : Math.max(guilds.length, app.approximate_guild_count ?? 0)),
      users: own?.members ?? users,
      commands,
      top,
      shards,
      checkedAt: Date.now(),
    };
    cache = { at: Date.now(), data };
    return data;
  } catch (e) {
    console.error("getStats failed", e);
    if (cache) return cache.data;
    return { servers: null, users: null, commands, top: [], shards: [], checkedAt: Date.now() };
  }
}
