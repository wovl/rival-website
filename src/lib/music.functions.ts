import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import songs from "@/data/music.json";

export type Track = { title: string; artist: string; cover: string | null; preview: string | null; lines: string[] };

const cache = new Map<string, Track>();

export const getTrack = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ term: z.string().min(1).max(80), lyrics: z.string().min(1).max(80) }).parse(d))
  .handler(async ({ data }): Promise<Track> => {
    // Only the songs the site itself plays. Without this, anyone could use this function to run
    // their own searches through our server, and fill its memory with the answers.
    if (!songs.some((s) => s.term === data.term && s.lyrics === data.lyrics)) throw new Error("That song isn't on the site.");
    const hit = cache.get(data.term);
    if (hit) return hit;
    let title = data.term;
    let artist = "";
    let cover: string | null = null;
    let preview: string | null = null;
    let lines: string[] = [];
    try {
      const r = await fetch(`https://itunes.apple.com/search?entity=song&limit=1&term=${encodeURIComponent(data.term)}`, { signal: AbortSignal.timeout(6_000) });
      const j = (await r.json()) as { results: { trackName: string; artistName: string; artworkUrl100?: string; previewUrl?: string }[] };
      const s = j.results[0];
      if (s) {
        title = s.trackName;
        artist = s.artistName;
        cover = s.artworkUrl100?.replace("100x100", "400x400") ?? null;
        preview = s.previewUrl ?? null;
      }
    } catch (e) {
      console.error("itunes failed", e);
    }
    try {
      const r = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(data.lyrics)}`, {
        headers: { "User-Agent": "bounty-site (https://lovable.app)" },
        signal: AbortSignal.timeout(6_000),
      });
      const j = (await r.json()) as { plainLyrics?: string | null }[];
      const p = j.find((x) => x.plainLyrics)?.plainLyrics ?? "";
      lines = p
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("["))
        .slice(0, 40);
    } catch (e) {
      console.error("lyrics failed", e);
    }
    const t = { title, artist, cover, preview, lines };
    cache.set(data.term, t);
    return t;
  });

// ---------------------------------------------------------------- the site's music player (site-music.tsx)
//
// The little player in the corner of the site. Since 21:11 on 2026-11-23 it is entirely the site's own
// (hesis: "make the Spotify thing fully custom, so you search up the song and it shows the songs from
// Spotify; custom, not direct, because it doesn't work"): our own panel, our own <audio>, no embedded
// Spotify player. Three things are asked for here, all on the server:
//   - searchSongs: Spotify's catalogue, through the bot (it holds the Spotify app keys). When the bot can't
//     search Spotify (no keys, or not answering), Deezer's public catalogue answers instead, and each song
//     says which (`from`), so the page never calls a Deezer result a Spotify one.
//   - topSongs: what the player starts on, Deezer's rap chart (no key needed).
//   - songPreview: a song's 30-second preview, asked for when it is played. Spotify no longer gives apps
//     previews, so a Spotify song's preview is the same recording on Deezer, found by its ISRC, or by its
//     title and artist on Deezer and then Apple. Previews are short-lived links, so they are fetched fresh.
// Whole songs can't be played this way (that needs each listener's own Spotify Premium login), and the
// panel says it plays previews.

export type Song = {
  /** "sp:<spotify id>" or "dz:<deezer id>". */
  key: string;
  title: string;
  artist: string;
  album: string;
  cover: string | null;
  ms: number;
  isrc: string | null;
  /** Where the song itself came from. */
  from: "spotify" | "deezer";
  /** The song's own page there. */
  link: string | null;
  /** A ready preview, when the catalogue gave one with the song (Deezer does). */
  preview: string | null;
};

const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;
const ISRC = /^[A-Z0-9]{12}$/;
/** Only these picture hosts are ever handed to a browser: Spotify's and Deezer's. */
const picture = (url: unknown) => (typeof url === "string" && /^https:\/\/([a-z0-9-]+\.)*(scdn\.co|spotifycdn\.com|dzcdn\.net)\//i.test(url) ? url : null);
/** Only these audio hosts: Deezer's and Apple's preview servers. */
const audio = (url: unknown) => (typeof url === "string" && /^https:\/\/([a-z0-9-]+\.)*(dzcdn\.net|itunes\.apple\.com|mzstatic\.com)\//i.test(url) ? url : null);

type DzTrack = { id?: unknown; title?: unknown; title_short?: unknown; duration?: unknown; preview?: unknown; isrc?: unknown; link?: unknown; artist?: { name?: unknown }; album?: { title?: unknown; cover_medium?: unknown } };
const fromDeezer = (t: DzTrack): Song | null => {
  const id = typeof t.id === "number" || (typeof t.id === "string" && /^\d+$/.test(t.id)) ? String(t.id) : null;
  const title = text(t.title_short, 120) || text(t.title, 120);
  if (!id || !title) return null;
  return {
    key: `dz:${id}`, title, artist: text(t.artist?.name, 120), album: text(t.album?.title, 120), cover: picture(t.album?.cover_medium),
    ms: typeof t.duration === "number" ? t.duration * 1000 : 0, isrc: typeof t.isrc === "string" && ISRC.test(t.isrc) ? t.isrc : null,
    from: "deezer", link: typeof t.link === "string" && t.link.startsWith("https://www.deezer.com/") ? t.link : null, preview: audio(t.preview),
  };
};
async function deezer(path: string): Promise<unknown> {
  const res = await fetch(`https://api.deezer.com${path}`, { signal: AbortSignal.timeout(6_000) });
  if (!res.ok) throw new Error(`deezer ${res.status}`);
  const body = (await res.json()) as { error?: unknown };
  if (body && typeof body === "object" && "error" in body && body.error) throw new Error("deezer error");
  return body;
}

async function limit(name: string, n: number) {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { slowDown, visitor } = await import("./security.server");
  slowDown(`${name}:${visitor(getRequest())}`, n, 60_000);
}

const searches = new Map<string, { at: number; songs: Song[] }>();

/** Search for songs: Spotify's catalogue through the bot, or Deezer's when that can't answer. Up to 12; kept for ten minutes. */
export const searchSongs = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ q: z.string().trim().min(2).max(60) }).parse(d))
  .handler(async ({ data }): Promise<Song[]> => {
    const key = data.q.toLowerCase().replace(/\s+/g, " ");
    const hit = searches.get(key);
    if (hit && Date.now() - hit.at < 600_000) return hit.songs;
    await limit("songs", 24);
    let songs: Song[] | null = null;
    try {
      const { botBase } = await import("./bot-base.server");
      const base = await botBase();
      if (base) {
        const res = await fetch(`${base.replace(/\/+$/, "")}/api/public/spotify/search?q=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(6_000) });
        if (res.ok) {
          const rows = ((await res.json()) as { tracks?: unknown }).tracks;
          songs = [];
          for (const row of Array.isArray(rows) ? rows.slice(0, 12) : []) {
            const r = row as { id?: unknown; title?: unknown; artist?: unknown; album?: unknown; cover?: unknown; ms?: unknown; isrc?: unknown };
            if (typeof r.id !== "string" || !SPOTIFY_ID.test(r.id) || !text(r.title, 120)) continue;
            songs.push({
              key: `sp:${r.id}`, title: text(r.title, 120), artist: text(r.artist, 120), album: text(r.album, 120), cover: picture(r.cover),
              ms: typeof r.ms === "number" && r.ms > 0 ? r.ms : 0, isrc: typeof r.isrc === "string" && ISRC.test(r.isrc) ? r.isrc : null,
              from: "spotify", link: `https://open.spotify.com/track/${r.id}`, preview: null,
            });
          }
        }
      }
    } catch (error) {
      console.error("spotify search failed", error instanceof Error ? error.message : error);
    }
    if (!songs) {
      try {
        const body = (await deezer(`/search?limit=12&q=${encodeURIComponent(key)}`)) as { data?: DzTrack[] };
        songs = (body.data ?? []).map(fromDeezer).filter((x): x is Song => Boolean(x));
      } catch (error) {
        console.error("deezer search failed", error instanceof Error ? error.message : error);
        throw new Error("Search isn't answering right now. Try again in a moment.");
      }
    }
    if (searches.size >= 300) searches.delete(searches.keys().next().value as string);
    searches.set(key, { at: Date.now(), songs });
    return songs;
  });

let top: { at: number; songs: Song[] } | null = null;

/** What the player starts on: Deezer's rap and hip-hop chart (genre 116). Kept for half an hour. */
export const topSongs = createServerFn({ method: "GET" }).handler(async (): Promise<Song[]> => {
  if (top && Date.now() - top.at < 1_800_000) return top.songs;
  try {
    const body = (await deezer("/chart/116/tracks?limit=30")) as { data?: DzTrack[] };
    const songs = (body.data ?? []).map(fromDeezer).filter((x): x is Song => Boolean(x));
    if (songs.length) top = { at: Date.now(), songs };
    return songs;
  } catch (error) {
    console.error("deezer chart failed", error instanceof Error ? error.message : error);
    return top?.songs ?? [];
  }
});

/** A song's 30-second preview, fetched fresh when it is played. Null when no catalogue has one. */
export const songPreview = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ key: z.string().regex(/^(sp:[A-Za-z0-9]{22}|dz:\d{1,20})$/), isrc: z.string().regex(ISRC).nullable(), title: z.string().max(120), artist: z.string().max(120) }).parse(d))
  .handler(async ({ data }): Promise<string | null> => {
    await limit("preview", 60);
    try {
      if (data.key.startsWith("dz:")) {
        const found = audio(((await deezer(`/track/${data.key.slice(3)}`)) as DzTrack).preview);
        if (found) return found;
      }
      if (data.isrc) {
        const found = audio(((await deezer(`/track/isrc:${data.isrc}`)) as DzTrack).preview);
        if (found) return found;
      }
    } catch { /* try by name */ }
    const words = `${data.title} ${data.artist}`.replace(/\s*[([].*?[)\]]/g, " ").trim();
    try {
      const body = (await deezer(`/search?limit=1&q=${encodeURIComponent(words)}`)) as { data?: DzTrack[] };
      const found = audio(body.data?.[0]?.preview);
      if (found) return found;
    } catch { /* try Apple */ }
    try {
      const res = await fetch(`https://itunes.apple.com/search?entity=song&limit=1&term=${encodeURIComponent(words)}`, { signal: AbortSignal.timeout(6_000) });
      const body = (await res.json()) as { results?: { previewUrl?: unknown }[] };
      return audio(body.results?.[0]?.previewUrl);
    } catch {
      return null;
    }
  });

// ---------------------------------------------------------------- the homepage's lyrics card (LyricsWidget)
//
// The live lyrics card on the homepage (hesis, 02:53 on 2026-12-03: "make live lyrics look like shown", an Apple
// Music style card). Timed lines from LRCLIB, the same free source the bot's own lyrics command uses. Only songs
// on the chart the card plays are looked up, and only the first dozen lines are sent: it is a preview of the
// feature, not a lyrics site.
export type TimedLine = { t: number; line: string };
const timed = new Map<string, TimedLine[]>();
export const widgetLyrics = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ title: z.string().min(1).max(120), artist: z.string().min(1).max(120), seconds: z.number().int().min(0).max(3600) }).parse(d))
  .handler(async ({ data }): Promise<TimedLine[]> => {
    const key = `${data.artist}|${data.title}`.toLowerCase();
    const hit = timed.get(key);
    if (hit) return hit;
    const chart = top?.songs ?? [];
    if (!chart.some((s) => s.title === data.title && s.artist === data.artist)) return [];
    await limit("lyrics", 20);
    let out: TimedLine[] = [];
    try {
      const q = new URLSearchParams({ track_name: data.title, artist_name: data.artist, ...(data.seconds ? { duration: String(data.seconds) } : {}) });
      const r = await fetch(`https://lrclib.net/api/get?${q}`, { headers: { "User-Agent": "bounty-site (https://rival.cx)" }, signal: AbortSignal.timeout(6_000) });
      const j = r.ok ? ((await r.json()) as { syncedLyrics?: string | null }) : null;
      out = String(j?.syncedLyrics ?? "")
        .split("\n")
        .map((l) => /^\[(\d+):(\d+(?:\.\d+)?)\]\s?(.*)$/.exec(l.trim()))
        .filter((m): m is RegExpExecArray => Boolean(m && (m[3] ?? "").trim()))
        .map((m) => ({ t: Number(m[1]) * 60 + Number(m[2]), line: (m[3] ?? "").trim().slice(0, 90) }))
        .slice(0, 12);
    } catch (error) {
      console.error("lrclib failed", error instanceof Error ? error.message : error);
      return [];
    }
    timed.set(key, out);
    if (timed.size > 60) timed.delete(timed.keys().next().value!);
    return out;
  });
