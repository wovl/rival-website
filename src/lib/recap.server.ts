// Server-only. The numbers and the song behind the recap (src/components/recap.tsx).
//
//   readStory()   rival itself, from the bot's public GET /api/public/story (its modules/dashboard/story.js): when it
//                 was made, the servers it is in by the day it joined, people and commands all time, the busiest day,
//                 the five most-used commands. Totals only. Kept two minutes.
//   readMine()    one person's own numbers, from the bot's GET /api/story, signed for that person the same way as every
//                 dashboard request (bot-sign.server.ts). Never kept here: the bot keeps it three minutes itself.
//   readSongs()   the songs behind it (data/recap.ts RECAP_SONGS), each looked up in Deezer's public catalogue and
//                 then Apple's: its name, artist, cover, its page there, and that catalogue's own 30-second preview.
//                 The site holds no music. Preview links are short-lived, so this is kept only ten minutes.
//   noteOpen()    tells the bot that one more person has opened the recap (it keeps one row per person).
//
// Everything the bot or a catalogue sends is checked field by field before it goes to a browser, and anything that
// can't be read is null: the page drops that slide (or plays without sound) and never fills a gap with a guess.
import { z } from "zod";
import { RECAP_SONGS } from "@/data/recap";

const count = z.number().finite().nonnegative();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const used = z.object({ command: z.string().min(1).max(64), uses: count });

const story = z.object({
  born: z.number().finite().nullable(),
  servers: count,
  members: count,
  joins: z.array(z.tuple([day, count])).max(3000),
  firstCommandAt: z.number().finite().nullable(),
  people: count.nullable(),
  commandsRun: count.nullable(),
  busiestDay: z.object({ day, commands: count }).nullable(),
  topCommands: z.array(used).max(5),
  voiceSeconds: count.nullable(),
  // People who have opened the recap, and when counting began. Missing from a bot older than the counter.
  opened: z.object({ count, since: z.number().finite().nullable() }).nullable().optional(),
});
export type Story = z.infer<typeof story>;

const place = z.object({ id: z.string().regex(/^\d{17,20}$/), name: z.string().max(120), icon: z.string().regex(/^(a_)?[a-f0-9]{8,64}$/).nullable() });
const mine = z.object({
  commands: count,
  firstUsed: z.number().finite().nullable(),
  top: z.array(used).max(5),
  bestDay: z.object({ day, commands: count }).nullable(),
  daysUsed: count,
  longestStreak: count,
  behind: z.object({ people: count, behind: count }).nullable(),
  messages: count.nullable(),
  messageServers: count.nullable(),
  topServer: place.extend({ messages: count }).nullable(),
  voiceSeconds: count.nullable(),
  voiceLongest: count.nullable(),
  voiceDays: count.nullable(),
  level: z.object({ level: count, xp: count, server: place }).nullable(),
});
export type MyStory = z.infer<typeof mine>;

export type RecapSong = { title: string; artist: string; cover: string | null; link: string | null; preview: string; from: "Deezer" | "Apple Music" };

async function bot() {
  const { botBase } = await import("./bot-base.server");
  const base = await botBase();
  return base ? base.replace(/\/+$/, "") : null;
}

let keptStory: { at: number; data: Story | null } | null = null;

export async function readStory(): Promise<Story | null> {
  if (keptStory && Date.now() - keptStory.at < (keptStory.data ? 120_000 : 10_000)) return keptStory.data;
  let data: Story | null = null;
  try {
    const base = await bot();
    if (base) {
      const res = await fetch(`${base}/api/public/story`, { signal: AbortSignal.timeout(6_000) });
      const parsed = res.ok ? story.safeParse(await res.json()) : null;
      if (parsed?.success) data = parsed.data;
      else if (res.ok) console.error("[recap] the bot's story did not have the expected shape");
    }
  } catch (error) {
    console.error("[recap] story failed", error instanceof Error ? error.message : error);
  }
  // A bot that can't be reached is asked again soon; the last good answer is kept in the meantime.
  if (!data && keptStory?.data) return keptStory.data;
  keptStory = { at: Date.now(), data };
  return data;
}

/** One logged-in person's own numbers, or null when the bot can't be asked. */
export async function readMine(user: { id: string; name: string }): Promise<MyStory | null> {
  try {
    const [base, { secret }, { botHeaders }] = await Promise.all([bot(), import("./secrets.server"), import("./bot-sign.server")]);
    const key = await secret("BOT_API_SECRET");
    if (!base || !key) return null;
    const to = new URL(`${base}/api/story`);
    const res = await fetch(to, {
      headers: await botHeaders(key, { user: user.id, name: user.name, method: "GET", target: to.pathname + to.search, body: null }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const parsed = mine.safeParse(await res.json());
    if (!parsed.success) console.error("[recap] a person's story did not have the expected shape");
    return parsed.success ? parsed.data : null;
  } catch (error) {
    console.error("[recap] mine failed", error instanceof Error ? error.message : error);
    return null;
  }
}

/* ------------------------------------------------------------------ who opened it */
export type Opened = { count: number; since: number | null };
/** Who the site signs as for someone without a login (the same stand-in the ratings use; the bot's RATER_SIGNER). */
const SITE_SIGNER = { id: "10000000000000000", name: "rival.cx" };

/**
 * One more open of the recap, for a logged-in person or for a browser's random id (with a keyed hash of the connection,
 * which the bot uses only to limit how many new browsers one connection can add). The bot answers with the count of
 * people so far; null when it can't be reached, and then nothing is shown rather than a stale or made-up number.
 */
export async function noteOpen(who: { user: { id: string; name: string } } | { viewer: string; place: string }): Promise<Opened | null> {
  try {
    const [base, { secret }, { botHeaders }] = await Promise.all([bot(), import("./secrets.server"), import("./bot-sign.server")]);
    const key = await secret("BOT_API_SECRET");
    if (!base || !key) return null;
    const to = new URL(`${base}/api/story/open`);
    const signer = "user" in who ? who.user : SITE_SIGNER;
    const body = "user" in who ? "{}" : JSON.stringify({ viewer: who.viewer, place: who.place });
    const res = await fetch(to, {
      method: "POST",
      headers: { "content-type": "application/json", ...(await botHeaders(key, { user: signer.id, name: signer.name, method: "POST", target: to.pathname, body })) },
      body,
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return null;
    const got = (await res.json()) as { count?: unknown; since?: unknown };
    if (typeof got.count !== "number" || !Number.isFinite(got.count) || got.count < 0) return null;
    // The next read of the story carries the new count.
    if (keptStory?.data) keptStory = { at: keptStory.at, data: { ...keptStory.data, opened: { count: got.count, since: typeof got.since === "number" ? got.since : null } } };
    return { count: Math.floor(got.count), since: typeof got.since === "number" ? got.since : null };
  } catch (error) {
    console.error("[recap] an open could not be counted", error instanceof Error ? error.message : error);
    return null;
  }
}

/* ------------------------------------------------------------------ the songs */
const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
/** Only these picture hosts are handed to a browser: Deezer's and Apple's. */
const picture = (url: unknown) => (typeof url === "string" && /^https:\/\/([a-z0-9-]+\.)*(dzcdn\.net|mzstatic\.com)\//i.test(url) ? url : null);
/** Only these audio hosts: Deezer's and Apple's preview servers. */
const audio = (url: unknown) => (typeof url === "string" && /^https:\/\/([a-z0-9-]+\.)*(dzcdn\.net|itunes\.apple\.com|mzstatic\.com)\//i.test(url) ? url : null);
/** A title or name down to its letters and digits, without a "(feat. …)" or "[Explicit]" tail. */
const plain = (v: string) => v.toLowerCase().replace(/\s*[([].*?[)\]]/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const sameTitle = (got: string, wanted: string) => plain(got) === plain(wanted);
const byArtist = (got: string, wanted: string) => plain(got).includes(plain(wanted));

type Wanted = (typeof RECAP_SONGS)[number];
type DzTrack = { title?: unknown; title_short?: unknown; preview?: unknown; link?: unknown; rank?: unknown; artist?: { name?: unknown }; album?: { cover_medium?: unknown } };
async function fromDeezer(want: Wanted, artist: string | null): Promise<RecapSong | null> {
  const q = artist ? `artist:"${artist}" track:"${want.title}"` : `track:"${want.title}"`;
  const res = await fetch(`https://api.deezer.com/search?limit=${artist ? 8 : 40}&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(6_000) });
  if (!res.ok) return null;
  const body = (await res.json()) as { data?: DzTrack[] };
  // Only the song that was asked for, never "something close": the title has to be the same, and the artist too when
  // one was named. With no artist named, the most played of the exact matches (Deezer's own rank).
  const fits = (body.data ?? []).filter((t) => audio(t.preview) && sameTitle(text(t.title_short, 140) || text(t.title, 140), want.title) && (!artist || byArtist(text(t.artist?.name, 120), artist)));
  const t = artist ? fits[0] : fits.sort((a, b) => (Number(b.rank) || 0) - (Number(a.rank) || 0))[0];
  if (!t) return null;
  return { title: text(t.title_short, 140) || text(t.title, 140), artist: text(t.artist?.name, 120), cover: picture(t.album?.cover_medium), link: typeof t.link === "string" && t.link.startsWith("https://www.deezer.com/") ? t.link : null, preview: audio(t.preview)!, from: "Deezer" };
}
type ItTrack = { trackName?: unknown; artistName?: unknown; previewUrl?: unknown; trackViewUrl?: unknown; artworkUrl100?: unknown };
async function fromApple(want: Wanted, artist: string | null): Promise<RecapSong | null> {
  // Apple's search has no "most played" to go by, so it is only asked when the artist is known.
  if (!artist) return null;
  const res = await fetch(`https://itunes.apple.com/search?entity=song&limit=8&term=${encodeURIComponent(`${want.title} ${artist}`)}`, { signal: AbortSignal.timeout(6_000) });
  if (!res.ok) return null;
  const body = (await res.json()) as { results?: ItTrack[] };
  const t = (body.results ?? []).find((x) => audio(x.previewUrl) && sameTitle(text(x.trackName, 140), want.title) && byArtist(text(x.artistName, 120), artist));
  if (!t) return null;
  return { title: text(t.trackName, 140), artist: text(t.artistName, 120), cover: picture(t.artworkUrl100), link: typeof t.trackViewUrl === "string" && t.trackViewUrl.startsWith("https://music.apple.com/") ? t.trackViewUrl : null, preview: audio(t.previewUrl)!, from: "Apple Music" };
}

async function findSong(want: Wanted): Promise<RecapSong | null> {
  for (const look of [fromDeezer, fromApple]) {
    for (const artist of want.artists.length ? want.artists : [null]) {
      try {
        const found = await look(want, artist);
        if (found) return found;
      } catch (error) {
        console.error("[recap] song lookup failed", want.title, artist, error instanceof Error ? error.message : error);
      }
    }
  }
  console.error("[recap] no catalogue had a preview of", want.title);
  return null;
}

let keptSongs: { at: number; data: RecapSong[] } | null = null;
let askingSongs: Promise<RecapSong[]> | null = null;

/** The songs that were found, in RECAP_SONGS's order. Empty when no catalogue answers: the recap then plays silent. */
export async function readSongs(): Promise<RecapSong[]> {
  if (keptSongs && Date.now() - keptSongs.at < (keptSongs.data.length === RECAP_SONGS.length ? 600_000 : 60_000)) return keptSongs.data;
  askingSongs ??= (async () => {
    const found = (await Promise.all(RECAP_SONGS.map(findSong))).filter((x): x is RecapSong => Boolean(x));
    keptSongs = { at: Date.now(), data: found };
    return found;
  })().finally(() => { askingSongs = null; });
  return askingSongs;
}
