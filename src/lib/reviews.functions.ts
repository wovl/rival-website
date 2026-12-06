// Reviews of bounty from servers it is in. hesis passed the words on from each server and named the
// server by its size, so the words live here and each one is put on a server by member count,
// using the list of bounty's servers Discord gives the site (listGuilds in discord.functions.ts).
// The server's name, icon, banner and member count are the live ones. There is no command for
// adding a review: a new one is added to REVIEWS below. The grammar and punctuation were tidied on
// 2026-11-21 because hesis asked; what each server said was left as it was.
import { createServerFn } from "@tanstack/react-start";

/** badge: Discord's partnered or verified mark first, then (as on the homepage's server row) in discovery, then boosted. */
export type ReviewServer = { id: string; name: string; icon: string | null; banner: string | null; members: number; badge: "verified" | "partnered" | "discoverable" | "boosted" | null };
/** What the page gets: no server IDs, pictures as full Discord CDN addresses. */
export type ServerReview = Omit<ReviewServer, "id"> & { text: string };

/**
 * The day the first batch of reviews closed (UTC). Those reviews came from servers bounty was already in.
 * On 2026-11-23 new servers of the same sizes joined (one of about 60,000 members, one of about 20,000),
 * two size ranges then held one server too many, and their reviews vanished from the homepage: the rule
 * below rightly refused to guess. Now a group says which side of this day its servers joined on, and the
 * bot says when it joined each server (its GET /api/public/joined), so a newcomer of the same size is not
 * counted for an older review, and the other way round.
 */
export const FIRST_BATCH_CLOSED = Date.UTC(2026, 10, 23);

/**
 * from/to are member counts (to is exclusive). `texts` go to the servers in that range, biggest
 * first, and only when exactly that many servers are in it: a review is never guessed onto a server.
 * `joined` narrows the range to servers bounty joined before or after FIRST_BATCH_CLOSED, and `name` to
 * the server called that.
 *
 * A review is the server's own words, passed on by hesis. Never write one for a server, even when the
 * server's owner offers to let us: add what they actually said, tidied for grammar at most.
 */
/** `name`, when given, also narrows the group to servers whose live name matches it: for a review hesis passed on by the server's name. */
export type ReviewGroup = { from: number; to: number; joined?: "before" | "after"; name?: RegExp; texts: string[] };

export const REVIEWS: ReviewGroup[] = [
  { from: 120_000, to: Infinity, joined: "before", texts: [
    "Being able to sit back and know the entire server is handled by bounty, all at once, is a huge relief with big traffic. Our biggest challenge was managing the server, and nothing has ever been easier.",
  ] },
  { from: 60_000, to: 120_000, joined: "before", texts: [
    "When the server needs bounty the most, god, does it deliver. The anti-nuke, the auto moderation, the general commands that keep the chat active: I have no words for how useful bounty is. Our server has never run smoother.",
  ] },
  { from: 15_000, to: 40_000, joined: "before", texts: [
    "For giveaways and events we used to use Discord's built-in utilities. Now that we've added bounty, we have all of that, customised our own way. Polls, games, stats, personal commands: nothing has ever made running a community this enjoyable.",
    "Bounty's configs make customising the bot in our server so easy. I don't think we'll ever have to worry about a bot's aesthetics again when we can customise the entire bot to our own liking.",
  ] },
  { from: 11_000, to: 15_000, joined: "before", texts: [
    "Thanks to bounty, this incredible server has become even more incredible. It has proved that it's not only reliable, but that it understands what servers yearn for in a bot.",
  ] },
  { from: 2_500, to: 4_000, joined: "before", texts: [
    "Bounty has been a game changer. It powers the entire server, from our chats to giveaways, announcements, polls, starboard, moderation, logging and fun.",
  ] },
  // Passed on by hesis at 17:37 on 2026-11-23, each from the server's owner, with the server named rather than
  // sized (punctuation tidied, the words theirs). Found by name among the servers that joined on or after
  // FIRST_BATCH_CLOSED; a name that matches no server, or more than one, shows nothing. The names as Discord shows
  // them (his screenshots): "afterhours" and "it's mason's /vacation".
  { from: 5_000, to: Infinity, joined: "after", name: /after[\s._/-]*hours/i, texts: [
    "Bounty is incredible. It puts hit bots to shame, and makes people feel stupid for going with the default. If you want a bot that's free and does it all for you, just add bounty. No words.",
  ] },
  { from: 5_000, to: Infinity, joined: "after", name: /mason['’`]?s?[\s._/-]*vacation/i, texts: [
    "We just got bounty here and, god damn, I wasn't expecting so much to be done for me. I feel genuinely sorry for myself that I ever had to do anything manually. Bounty is like the AI of Discord: extremely useful, just not wasteful!",
  ] },
];

/**
 * Which server each review belongs to. Biggest server first. `joinedAt` is when bounty joined each
 * server (server ID to a time in ms), from the bot; without it (the bot didn't answer) the groups are
 * matched by size alone, as before, and a range with a newcomer in it shows nothing.
 */
export function matchReviews(servers: ReviewServer[], groups: ReviewGroup[] = REVIEWS, joinedAt: Record<string, number> | null = null): ServerReview[] {
  const out: ServerReview[] = [];
  for (const group of groups) {
    const fit = servers
      .filter((s) => s.members >= group.from && s.members < group.to && (!group.name || group.name.test(s.name)))
      .filter((s) => {
        if (!group.joined || !joinedAt) return true;
        const at = joinedAt[s.id];
        // A server the bot gave no date for is on neither side: it is left out rather than guessed.
        return typeof at === "number" && (group.joined === "before" ? at < FIRST_BATCH_CLOSED : at >= FIRST_BATCH_CLOSED);
      })
      .sort((a, b) => b.members - a.members);
    if (fit.length !== group.texts.length) continue;
    fit.forEach(({ id: _id, ...s }, i) => out.push({ ...s, text: group.texts[i]! }));
  }
  return out.sort((a, b) => b.members - a.members);
}

/** When bounty joined its larger servers, from the bot. Null when the bot doesn't answer or sends something else. */
async function joinedDates(): Promise<Record<string, number> | null> {
  try {
    const { botBase } = await import("./bot-base.server");
    const base = await botBase();
    if (!base) return null;
    const res = await fetch(`${base.replace(/\/+$/, "")}/api/public/joined`, { signal: AbortSignal.timeout(4_000) });
    if (!res.ok) return null;
    const body = (await res.json()) as { joined?: unknown };
    if (!body.joined || typeof body.joined !== "object") return null;
    const out: Record<string, number> = {};
    for (const [id, at] of Object.entries(body.joined as Record<string, unknown>)) {
      if (/^\d{15,22}$/.test(id) && typeof at === "number" && Number.isFinite(at) && at > 0) out[id] = at;
    }
    return out;
  } catch {
    return null;
  }
}

const hash = (h: unknown) => (typeof h === "string" && /^[\w]{6,64}$/.test(h) ? h : null);

let cache: { at: number; data: ServerReview[] } | null = null;
/** The last join dates the bot gave. A server's date never changes, so they stand in when the bot doesn't answer. */
let joinedMemo: Record<string, number> | null = null;

/**
 * The reviews with their servers, at most a minute old. When Discord can't be reached the last good
 * copy is given again; with none at all this throws, so the homepage asks again a moment later instead
 * of keeping an empty list (it used to keep one for a minute, and the reviews went missing until a
 * refresh). Without join dates from the bot, the last ones it gave are used; with none ever, the
 * size-only match is kept for ten seconds only, so the next visit asks the bot again.
 */
export const getReviews = createServerFn({ method: "GET" }).handler(async (): Promise<ServerReview[]> => {
  if (cache && Date.now() - cache.at < 60_000) return cache.data;
  try {
    const { listGuilds } = await import("./discord.functions");
    const [guilds, asked] = await Promise.all([listGuilds(), joinedDates()]);
    if (asked) joinedMemo = asked;
    const joinedAt = asked ?? joinedMemo;
    const servers = guilds.filter((g) => /^\d{15,22}$/.test(g.id)).map((g): ReviewServer => {
      const icon = hash(g.icon);
      const banner = hash(g.banner);
      const f = g.features ?? [];
      return {
        id: g.id,
        name: String(g.name).slice(0, 100),
        icon: icon && `https://cdn.discordapp.com/icons/${g.id}/${icon}.png?size=128`,
        // The picture the card takes its colours from.
        banner: banner && `https://cdn.discordapp.com/banners/${g.id}/${banner}.png?size=480`,
        members: g.approximate_member_count ?? 0,
        badge: f.includes("PARTNERED") ? "partnered" : f.includes("VERIFIED") ? "verified" : f.includes("DISCOVERABLE") ? "discoverable"
          : f.some((x) => ["ANIMATED_ICON", "BANNER", "INVITE_SPLASH", "VANITY_URL", "ANIMATED_BANNER"].includes(x)) ? "boosted" : null,
      };
    });
    const data = matchReviews(servers, REVIEWS, joinedAt);
    // A size-only match can leave reviews out (see matchReviews), so it isn't kept long, nor put over a fuller copy.
    if (!joinedAt && cache && cache.data.length > data.length) return cache.data;
    cache = { at: joinedAt ? Date.now() : Date.now() - 50_000, data };
    return data;
  } catch (error) {
    if (cache) return cache.data;
    console.error("getReviews failed", error);
    throw new Error("Reviews are loading");
  }
});
