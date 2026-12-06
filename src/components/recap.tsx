/**
 * The recap (hesis, 2026-12-05, with recordings of Spotify's Wrapped: "create this, in rival's like content… styled
 * like this, not completely… go through how old we are, how we have grown, how many rebrands we have had… if they're
 * logged in, make it about them"). A full-screen story, one thought to a screen, with songs behind it.
 *
 * What was taken from the recordings is the shape of the thing: a black screen with soft bands of colour moving at
 * its edges, wide heavy lettering in one colour, numbers that count up, short lists, cards, round buttons at the top,
 * a page you scroll down through, and a board at the end to go back to any part. The drawings, colours, words and
 * every number are rival's own; nothing of Spotify's (its name for this, its logo, its lettering, its sentences) is
 * used.
 *
 * Two tellings from the same slides:
 *   - nobody logged in: rival itself. How many people have opened this, when rival was made, the servers it is in and
 *     when it joined them, the biggest of them, commands run, voice hours, updates, every look it has had
 *     (data/recap.ts ERAS), hesis's note, a goodbye.
 *   - logged in: that person first (their commands, top five, streak, messages, voice, level, servers they run with
 *     rival), then the same story of rival. Whose numbers they are is decided only by the signed login on the server
 *     (getMyRecap); a browser that merely logged in once before gets rival's telling and a button to log in.
 *
 * Every number is read (statsQuery, recapQuery, myRecapQuery, the changelog) and a slide whose number could not be
 * read is left out. Nothing is estimated or rounded up. "People who have opened it" is one row per person in the
 * bot's database, counted as soon as the recap is shown (openRecap), never a figure typed in here.
 *
 * How it runs (his second pass, 01:01 and 01:05 the same night: "swipe down not to the right and it animates down…
 * remove the progress bar… remove the time limit too, if they take ages show the scroll down pop up… the afterwards
 * bit where you see a recap"):
 *   - The first screen waits for a tap (which is also what lets a browser start sound). The slides are fixed at that
 *     moment, so the story does not rearrange itself if something loads late.
 *   - Nothing moves on by itself. Each slide is a page: swipe up, scroll, press the arrow keys or the Next button and
 *     the next page comes up from below; the other way brings the last one back down. A turn takes a second and eases
 *     in and out (he found the first, quicker one too snappy). After seven seconds on a page a small "Scroll down"
 *     appears.
 *   - Past the last page is the board (Hub): a summary card, a tile for every part with a tick on the ones seen, and
 *     Replay. A browser that has finished the story once opens straight onto the board.
 *   - The songs are catalogue previews, thirty seconds each, one after the other and round again (recap.server.ts
 *     readSongs), named at the top with a link. The speaker button mutes them and remembers.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode, type WheelEvent as RWheelEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, Check, ChevronLeft, Play, RotateCcw, Share } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { DiscordIcon } from "@/components/icons";
import updates from "@/data/changelog.json";
import { ERAS, OWNER_NOTE, type Era } from "@/data/recap";
import { statsQuery, sessionQuery } from "@/lib/queries";
import { myRecapQuery, openRecap, recapQuery, type MyStory, type Opened, type RecapSong, type Story } from "@/lib/recap.functions";
import { CLIENT_ID, INVITE_URL, PREFIX, defaultAvatar, fmt, guildIcon } from "@/lib/site";
import type { Stats } from "@/lib/discord.functions";

/** When rival's bot account was made: Discord writes the moment into every ID. */
export const BORN = Number((BigInt(CLIENT_ID) >> 22n) + 1420070400000n);
const DAY = 86_400_000;
export const daysOld = (now = Date.now()) => Math.max(1, Math.floor((now - BORN) / DAY));

const TONES = {
  teal: ["#6fd6cc", "#3f6fff", "#b9f25e"],
  violet: ["#b9a2ff", "#ff62a9", "#57c9ff"],
  coral: ["#ff8a6c", "#ffd45e", "#b866ff"],
  lime: ["#cdf45e", "#27d3b7", "#8672ff"],
  rose: ["#ff86bb", "#ffb561", "#7ea6ff"],
} as const;
type Tone = keyof typeof TONES;
type Scene = "arcs" | "tunnel" | "ribbon" | "orb" | "rise";
/** `name` is what the part is called on the board at the end; a slide without one belongs to the part before it. */
type Slide = { id: string; tone: Tone; scene: Scene; body: ReactNode; name?: string };
/** A line of the summary card: a number or word, and what it is. */
type Fact = { v: string; k: string };

/** True inside a page that is on its way out: its numbers stand at their final value and nothing in it animates. */
const Still = createContext(false);
/** How many people have opened the recap, as the bot last said (the viewer included once their own open is counted). */
const OpenedCount = createContext<Opened | null>(null);

const longDate = (t: number | string) => new Date(typeof t === "string" ? `${t}T12:00:00Z` : t).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortDate = (t: number | string) => new Date(typeof t === "string" ? `${t}T12:00:00Z` : t).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
/** The class for a big number: shorter numbers are set larger, so every one fits the width of a phone. */
const big = (n: number) => { const len = fmt(n).length; return `rc-w rc-num${len >= 8 ? " rc-num-long" : len >= 6 ? " rc-num-mid" : ""}`; };
/** "3 hours 20 minutes", "45 minutes": time as people say it. */
function spell(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h >= 100) return plural(h, "hour");
  if (h > 0) return m ? `${plural(h, "hour")} ${plural(m, "minute")}` : plural(h, "hour");
  return plural(Math.max(1, m), "minute");
}

/* ------------------------------------------------------------------ pieces */
/** One line of a slide. Lines come up one after another; `i` is the place in that order. */
function Line({ i, className, children }: { i: number; className?: string; children: ReactNode }) {
  return <div className={`rc-line${className ? ` ${className}` : ""}`} style={{ "--i": i } as CSSProperties}>{children}</div>;
}

/** A number that counts up to its value as its slide opens. */
function Count({ to, wait = 350, ms = 1500 }: { to: number; wait?: number; ms?: number }) {
  const still = useContext(Still);
  const [n, setN] = useState(still ? to : 0);
  useEffect(() => {
    if (still || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(to); return; }
    let raf = 0;
    const start = performance.now() + wait;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / ms));
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, wait, ms, still]);
  return <>{fmt(n)}</>;
}

type Row = { key: string; name: string; value: string; img?: string | null; mono?: boolean };
function Rows({ rows, from = 1 }: { rows: Row[]; from?: number }) {
  return (
    <ol className="rc-rows">
      {rows.map((r, i) => (
        <li key={r.key} className="rc-line" style={{ "--i": from + i } as CSSProperties}>
          <span className="rc-w rc-rank">{i + 1}</span>
          {r.img !== undefined && (r.img ? <img src={r.img} alt="" referrerPolicy="no-referrer" /> : <i className="rc-noimg">{r.name.trim().charAt(0).toUpperCase()}</i>)}
          <b className={r.mono ? "rc-mono" : "rc-w"}>{r.name}</b>
          <small>{r.value}</small>
        </li>
      ))}
    </ol>
  );
}

/** The servers rival is in today, added up by the day it joined each: one line climbing from the first to now. */
function Growth({ joins }: { joins: [string, number][] }) {
  const { path, area, first } = useMemo(() => {
    const days = joins.map(([d, n]) => [Date.parse(`${d}T00:00:00Z`), n] as const).filter(([t]) => Number.isFinite(t)).sort((a, b) => a[0] - b[0]);
    const start = Math.min(BORN, days[0]?.[0] ?? BORN);
    const end = Date.now();
    const total = days.reduce((n, [, c]) => n + c, 0) || 1;
    let sum = 0;
    const pts: [number, number][] = [[0, 100]];
    for (const [t, c] of days) {
      const x = ((t - start) / Math.max(DAY, end - start)) * 300;
      pts.push([x, 100 - (sum / total) * 92]);
      sum += c;
      pts.push([x, 100 - (sum / total) * 92]);
    }
    pts.push([300, 100 - (sum / total) * 92]);
    const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
    return { path: line, area: `${line} L300 100 L0 100 Z`, first: days[0]?.[0] ?? null };
  }, [joins]);
  return (
    <figure className="rc-chart">
      <svg viewBox="0 0 300 104" preserveAspectRatio="none" aria-hidden>
        <defs><linearGradient id="rc-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--a)" stopOpacity=".42" /><stop offset="1" stopColor="var(--a)" stopOpacity="0" /></linearGradient></defs>
        <path d={area} fill="url(#rc-fill)" className="rc-chart-area" />
        <path d={path} fill="none" stroke="var(--a)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="rc-chart-line" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption><span>{first ? shortDate(first) : ""}</span><span>today</span></figcaption>
    </figure>
  );
}

/** One of rival's looks, as a card that turns over as its slide opens. */
function EraCard({ era, n, of }: { era: Era; n: number; of: number }) {
  return (
    <div className="rc-era" style={{ "--e1": era.tone[0], "--e2": era.tone[1] } as CSSProperties}>
      <div className="rc-era-in">
        <span className="rc-w rc-era-no">{n}/{of}</span>
        <span className="rc-era-called">{era.called}</span>
        <div className="rc-era-art" data-fit={era.fit ?? "round"}>
          {era.img ? <img src={era.img} alt="" /> : (
            <svg viewBox="0 0 100 100" aria-hidden><path d="M50 6 L59 41 L94 50 L59 59 L50 94 L41 59 L6 50 L41 41 Z" fill="#fff" /></svg>
          )}
        </div>
        <b className="rc-w rc-era-name">{era.name}</b>
        <small className="rc-era-when">{era.when}</small>
        <p>{era.line}</p>
      </div>
    </div>
  );
}

/**
 * "N people have opened their recap." The number is the bot's own count: `before` is what it said when the story
 * loaded, and once this viewer's own visit has been counted (as the recap opens) the newer count takes over. Never a
 * guess: with nobody counted yet it says so in words.
 */
function OpenedSlide({ before }: { before: Opened }) {
  const now = useContext(OpenedCount);
  const count = Math.max(before.count, now?.count ?? 0);
  const since = now?.since ?? before.since;
  return (
    <>
      <Line i={0} className="rc-w rc-kicker">So far</Line>
      {count >= 1 ? (
        <>
          <Line i={1} className={big(count)}><Count to={count} /></Line>
          <Line i={2} className="rc-w rc-big">{count === 1 ? "person has seen the recap" : "people have seen the recap"}</Line>
          <Line i={4} className="rc-sub">{count === 1 ? "That one is you." : "You are one of them."}</Line>
        </>
      ) : <Line i={1} className="rc-w rc-big">You are one of the first to see this.</Line>}
      {since && <Line i={5}><span className="rc-note">Counted one per person since {longDate(since)}.</span></Line>}
    </>
  );
}

/* ------------------------------------------------------------------ the slides */
type Me = { id: string; username: string; global_name: string | null; avatar: string | null };
type Deck = { me: Me | null; guilds: { id: string; name: string; icon: string | null; hasBot?: boolean }[]; story: Story | null; mine: MyStory | null; stats: Stats | null };

function build({ me, guilds, story, mine, stats }: Deck): { slides: Slide[]; facts: Fact[] } {
  const out: Slide[] = [];
  const add = (s: Slide | null | false | undefined | 0 | "") => { if (s) out.push(s); };
  const days = daysOld();
  const servers = stats?.servers ?? story?.servers ?? null;
  const members = stats?.users ?? story?.members ?? null;
  const name = me ? (me.global_name || me.username) : null;
  const face = me ? (me.avatar ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=256` : defaultAvatar(me.id)) : null;

  /* ---- the first screen */
  add({
    id: "intro", tone: "teal", scene: "arcs",
    body: me ? (
      <>
        <Line i={0}><img className="rc-face" src={face!} alt="" referrerPolicy="no-referrer" onError={(e) => {
          // The picture saved at login is gone (changed since): Discord's default one for the account instead, then rival's.
          const img = e.currentTarget; const fallback = defaultAvatar(me.id);
          img.src = img.src === fallback ? "/images/brand/rival-avatar-256.webp?v=1" : fallback;
        }} /></Line>
        <Line i={1} className="rc-w rc-kicker">rival Recap</Line>
        <Line i={2} className="rc-w rc-big">Hey {name}.</Line>
        <Line i={3} className="rc-sub">This is you and rival, so far.</Line>
      </>
    ) : (
      <>
        <Line i={0}><img className="rc-face" src="/images/brand/rival-avatar-256.webp?v=1" alt="" /></Line>
        <Line i={1} className="rc-w rc-kicker">rival Recap</Line>
        <Line i={2} className="rc-w rc-big">This is rival, so far.</Line>
        <Line i={3} className="rc-sub">{fmt(days)} days, a few names and a lot of servers.</Line>
      </>
    ),
  });

  /* ---- how many people have opened this (the bot's count, one per person; the slide is left out if it has no counter) */
  add(story?.opened && { id: "opened", name: "Who has opened it", tone: "violet", scene: "tunnel", body: <OpenedSlide before={story.opened} /> });

  /* ---- the person, when someone is logged in */
  if (me) {
    const run = guilds.filter((g) => g.hasBot);
    add(mine?.firstUsed && {
      id: "me-since", name: "Your first day", tone: "violet", scene: "rise",
      body: (
        <>
          <Line i={0} className="rc-w rc-kicker">You first used rival on</Line>
          <Line i={1} className="rc-w rc-big">{longDate(mine.firstUsed)}</Line>
          <Line i={3} className={big(Math.max(1, Math.floor((Date.now() - mine.firstUsed) / DAY)))}><Count to={Math.max(1, Math.floor((Date.now() - mine.firstUsed) / DAY))} ms={1000} wait={900} /></Line>
          <Line i={4} className="rc-w rc-big">{Math.floor((Date.now() - mine.firstUsed) / DAY) <= 1 ? "day ago" : "days ago"}</Line>
          {mine.firstUsed > BORN && <Line i={6} className="rc-sub">rival was {plural(Math.max(1, Math.floor((mine.firstUsed - BORN) / DAY)), "day")} old.</Line>}
        </>
      ),
    });
    add(mine && mine.commands > 0 && {
      id: "me-commands", name: "Your commands", tone: "lime", scene: "arcs",
      body: (
        <>
          <Line i={0} className="rc-w rc-kicker">Since then you have run</Line>
          <Line i={1} className={big(mine.commands)}><Count to={mine.commands} /></Line>
          <Line i={2} className="rc-w rc-big">{mine.commands === 1 ? "command" : "commands"}</Line>
          {mine.behind && mine.behind.people >= 20 && mine.behind.behind > 0 && (
            <Line i={4} className="rc-sub">More than {fmt(mine.behind.behind)} of the {fmt(mine.behind.people)} people who have ever run one.</Line>
          )}
        </>
      ),
    });
    add(mine && mine.top.length >= 2 && {
      id: "me-top", name: "Your top five", tone: "coral", scene: "ribbon",
      body: (
        <>
          <Line i={0} className="rc-w rc-kicker">The ones you reach for</Line>
          <Rows from={1} rows={mine.top.map((c) => ({ key: c.command, name: `${PREFIX}${c.command}`, value: plural(c.uses, "time"), mono: true }))} />
        </>
      ),
    });
    add(mine && (mine.longestStreak >= 2 || mine.bestDay) && {
      id: "me-streak", name: "Your streak", tone: "rose", scene: "tunnel",
      body: (
        <>
          {mine.longestStreak >= 2 ? (
            <>
              <Line i={0} className="rc-w rc-kicker">Your longest run</Line>
              <Line i={1} className={big(mine.longestStreak)}><Count to={mine.longestStreak} ms={900} /></Line>
              <Line i={2} className="rc-w rc-big">days in a row</Line>
            </>
          ) : <Line i={0} className="rc-w rc-big">Your biggest day</Line>}
          {mine.bestDay && <Line i={4} className="rc-sub">Your biggest day was {shortDate(mine.bestDay.day)}: {plural(mine.bestDay.commands, "command")}.</Line>}
        </>
      ),
    });
    add(mine && (mine.messages ?? 0) > 0 && {
      id: "me-messages", name: "Your messages", tone: "teal", scene: "orb",
      body: (
        <>
          <Line i={0} className="rc-w rc-kicker">rival has counted</Line>
          <Line i={1} className={big(mine.messages!)}><Count to={mine.messages!} /></Line>
          <Line i={2} className="rc-w rc-big">{mine.messages === 1 ? "message from you" : "messages from you"}</Line>
          {mine.topServer && (
            <Line i={4} className="rc-sub rc-with">
              {mine.topServer.icon ? <img src={guildIcon(mine.topServer.id, mine.topServer.icon, 64)!} alt="" referrerPolicy="no-referrer" /> : null}
              <span>{fmt(mine.topServer.messages)} of them in {mine.topServer.name}.</span>
            </Line>
          )}
        </>
      ),
    });
    add(mine && (mine.voiceSeconds ?? 0) >= 600 && {
      id: "me-voice", name: "Your voice time", tone: "violet", scene: "arcs",
      body: (
        <>
          <Line i={0} className="rc-w rc-kicker">In voice you spent</Line>
          <Line i={1} className="rc-w rc-big rc-bigger">{spell(mine.voiceSeconds!)}</Line>
          {(mine.voiceLongest ?? 0) >= 600 && <Line i={3} className="rc-sub">Your longest single stretch was {spell(mine.voiceLongest!)}.</Line>}
        </>
      ),
    });
    add(mine?.level && {
      id: "me-level", name: "Your level", tone: "lime", scene: "rise",
      body: (
        <>
          <Line i={0} className="rc-w rc-kicker">Your highest level</Line>
          <Line i={1} className={big(mine.level.level)}><Count to={mine.level.level} ms={900} /></Line>
          <Line i={3} className="rc-sub rc-with">
            {mine.level.server.icon ? <img src={guildIcon(mine.level.server.id, mine.level.server.icon, 64)!} alt="" referrerPolicy="no-referrer" /> : null}
            <span>in {mine.level.server.name}, with {fmt(mine.level.xp)} XP.</span>
          </Line>
        </>
      ),
    });
    add(run.length > 0 && {
      id: "me-servers", name: "Your servers", tone: "coral", scene: "orb",
      body: (
        <>
          <Line i={0} className="rc-w rc-kicker">You help run</Line>
          <Line i={1} className={big(run.length)}><Count to={run.length} ms={700} /></Line>
          <Line i={2} className="rc-w rc-big">{run.length === 1 ? "server with rival in it" : "servers with rival in them"}</Line>
          <Line i={4}>
            <span className="rc-icons">
              {run.slice(0, 7).map((g) => (g.icon ? <img key={g.id} src={guildIcon(g.id, g.icon, 64)!} alt={g.name} title={g.name} referrerPolicy="no-referrer" /> : <i key={g.id} className="rc-noimg" title={g.name}>{g.name.trim().charAt(0).toUpperCase()}</i>))}
              {run.length > 7 && <i className="rc-noimg">+{run.length - 7}</i>}
            </span>
          </Line>
        </>
      ),
    });
    // Logged in, and rival has nothing counted for them yet: say so plainly.
    add(mine && mine.commands === 0 && !(mine.messages ?? 0) && {
      id: "me-none", name: "Your numbers", tone: "violet", scene: "rise",
      body: (
        <>
          <Line i={0} className="rc-w rc-big">Nothing counted for you yet.</Line>
          <Line i={2} className="rc-sub">Run a command in a server with rival and it starts counting from there.</Line>
        </>
      ),
    });
    add({
      id: "bridge", tone: "teal", scene: "tunnel",
      body: (
        <>
          <Line i={0} className="rc-w rc-big">And rival itself?</Line>
          <Line i={2} className="rc-sub">Here is how it got here.</Line>
        </>
      ),
    });
  }

  /* ---- rival */
  add({
    id: "born", name: "The start", tone: "violet", scene: "rise",
    body: (
      <>
        <Line i={0} className="rc-w rc-kicker">It started on</Line>
        <Line i={1} className="rc-w rc-big">{longDate(BORN)}</Line>
        <Line i={3} className={big(days)}><Count to={days} ms={1100} wait={900} /></Line>
        <Line i={4} className="rc-w rc-big">days ago</Line>
        <Line i={6} className="rc-sub">The day its bot account was made.</Line>
      </>
    ),
  });
  add(servers !== null && {
    id: "grown", name: "Servers", tone: "lime", scene: "arcs",
    body: (
      <>
        <Line i={0} className="rc-w rc-kicker">Today it is in</Line>
        <Line i={1} className={big(servers)}><Count to={servers} /></Line>
        <Line i={2} className="rc-w rc-big">servers</Line>
        {members !== null && <Line i={3} className="rc-sub">with {fmt(members)} members between them.</Line>}
        {story && story.joins.length >= 3 && (
          <Line i={5} className="rc-wide">
            <Growth joins={story.joins} />
            <span className="rc-note">The servers rival is in today, by the day it joined each.</span>
          </Line>
        )}
      </>
    ),
  });
  add(stats && stats.top.length >= 3 && {
    id: "biggest", name: "Biggest rooms", tone: "coral", scene: "ribbon",
    body: (
      <>
        <Line i={0} className="rc-w rc-kicker">The biggest rooms it is in</Line>
        <Rows from={1} rows={stats.top.slice(0, 5).map((g) => ({ key: g.id, name: g.name, value: `${fmt(g.members)} members`, img: guildIcon(g.id, g.icon, 64) }))} />
      </>
    ),
  });
  add(story?.commandsRun ? {
    id: "commands", name: "Commands", tone: "rose", scene: "tunnel",
    body: (
      <>
        <Line i={0} className="rc-w rc-kicker">People have run</Line>
        <Line i={1} className={big(story.commandsRun)}><Count to={story.commandsRun} /></Line>
        <Line i={2} className="rc-w rc-big">commands</Line>
        <Line i={4} className="rc-sub">
          {story.people ? `${fmt(story.people)} people so far` : "so far"}{stats ? `, with ${fmt(stats.commands)} different commands to pick from.` : "."}
        </Line>
        {/* The counter is younger than rival: say when it began, so the number is not read as "since the start". */}
        {story.firstCommandAt && <Line i={5}><span className="rc-note">Counted since {shortDate(story.firstCommandAt)}.</span></Line>}
      </>
    ),
  } : stats && {
    id: "commands", name: "Commands", tone: "rose", scene: "tunnel",
    body: (
      <>
        <Line i={0} className="rc-w rc-kicker">It knows</Line>
        <Line i={1} className={big(stats.commands)}><Count to={stats.commands} /></Line>
        <Line i={2} className="rc-w rc-big">commands</Line>
      </>
    ),
  });
  add(story && (story.voiceSeconds ?? 0) >= 3600 && {
    id: "voice", name: "Voice hours", tone: "lime", scene: "orb",
    body: (
      <>
        <Line i={0} className="rc-w rc-kicker">It has kept people company for</Line>
        <Line i={1} className={big(Math.floor(story.voiceSeconds! / 3600))}><Count to={Math.floor(story.voiceSeconds! / 3600)} /></Line>
        <Line i={2} className="rc-w rc-big">hours in voice</Line>
        <Line i={4} className="rc-sub">Everyone's time in voice channels that rival has counted, added up.</Line>
      </>
    ),
  });
  add(story && story.topCommands.length >= 3 && {
    id: "top", name: "Top commands", tone: "teal", scene: "ribbon",
    body: (
      <>
        <Line i={0} className="rc-w rc-kicker">What everyone reaches for</Line>
        <Rows from={1} rows={story.topCommands.map((c) => ({ key: c.command, name: `${PREFIX}${c.command}`, value: plural(c.uses, "time"), mono: true }))} />
      </>
    ),
  });
  {
    const all = updates as { number: number; date: string }[];
    const dates = all.map((u) => u.date).sort();
    const first = dates[0];
    const perDay = new Map<string, number>();
    for (const d of dates) perDay.set(d, (perDay.get(d) ?? 0) + 1);
    const busiest = [...perDay].sort((a, b) => b[1] - a[1])[0];
    // How many a day that works out to, from the first one listed to today.
    const perDayNow = first ? Math.round(all.length / Math.max(1, Math.round((Date.now() - Date.parse(`${first}T00:00:00Z`)) / DAY))) : 0;
    add(all.length > 0 && first && {
      id: "updates", name: "Updates", tone: "violet", scene: "orb",
      body: (
        <>
          <Line i={0} className="rc-w rc-kicker">It is on update</Line>
          <Line i={1} className={big(all[0]!.number)}><Count to={all[0]!.number} ms={1100} /></Line>
          <Line i={3} className="rc-sub">{fmt(all.length)} of them since {shortDate(first)}{perDayNow >= 2 ? `, about ${perDayNow} a day` : ""}.</Line>
          {busiest && busiest[1] > 1 && <Line i={4} className="rc-sub">The busiest day was {shortDate(busiest[0])}: {fmt(busiest[1])} updates.</Line>}
        </>
      ),
    });
  }

  /* ---- every look it has had */
  const names = new Set(ERAS.map((e) => e.called)).size;
  add({
    id: "looks", name: "Every look", tone: "coral", scene: "tunnel",
    body: (
      <>
        <Line i={0} className="rc-w rc-kicker">And it kept changing its face</Line>
        <Line i={1} className="rc-w rc-big">From Lucky Star to cats to this.</Line>
        <Line i={3} className="rc-sub">{plural(ERAS.length, "look")} and {plural(names, "name")} in {fmt(days)} days.</Line>
      </>
    ),
  });
  ERAS.forEach((era, i) => add({
    id: `era-${i}`, tone: (["violet", "lime", "violet", "rose", "coral", "teal"] as Tone[])[i % 6]!, scene: "rise",
    body: <EraCard era={era} n={i + 1} of={ERAS.length} />,
  }));

  /* ---- hesis's note */
  add({
    id: "note", name: "From hesis", tone: "teal", scene: "orb",
    body: (
      <>
        <Line i={0}>
          <span className="rc-by">
            <img src={OWNER_NOTE.img} alt="" />
            <span><b>{OWNER_NOTE.name}</b><small>{OWNER_NOTE.role}</small></span>
          </span>
        </Line>
        <div className="rc-quote">
          {OWNER_NOTE.lines.map((line, i) => <p key={i} className="rc-line" data-aside={line.startsWith("(") || undefined} style={{ "--i": 3 + i * 5 } as CSSProperties}>{line}</p>)}
        </div>
      </>
    ),
  });

  /* ---- goodbye */
  add({
    id: "end", tone: "lime", scene: "arcs",
    body: (
      <>
        <Line i={0}><img className="rc-face" src="/images/brand/rival-avatar-256.webp?v=1" alt="" /></Line>
        <Line i={1} className="rc-w rc-big">Thanks for being here.</Line>
        <Line i={2} className="rc-sub">{me ? "Every command from here on counts toward the next one." : "Log in and the next one is about you."}</Line>
        <Line i={4}>
          <span className="rc-ends">
            <a href={INVITE_URL} className="rc-btn rc-btn-main" data-act>Add rival to Discord</a>
            {!me && <a href={`/api/public/auth/login?next=${encodeURIComponent("/?recap=1")}`} className="rc-btn" data-act><DiscordIcon aria-hidden /> Log in to see yours</a>}
          </span>
        </Line>
      </>
    ),
  });
  /* ---- the summary card on the board: the same numbers again, shortest first */
  const facts: Fact[] = [];
  if (me && mine) {
    if (mine.commands > 0) facts.push({ v: fmt(mine.commands), k: mine.commands === 1 ? "command run by you" : "commands run by you" });
    if (mine.top[0]) facts.push({ v: `${PREFIX}${mine.top[0].command}`, k: "your most used" });
    if (mine.longestStreak >= 2) facts.push({ v: `${fmt(mine.longestStreak)} days`, k: "your longest streak" });
    if ((mine.messages ?? 0) > 0) facts.push({ v: fmt(mine.messages!), k: "messages counted" });
  }
  facts.push({ v: `${fmt(days)} days`, k: "since rival was made" });
  if (servers !== null) facts.push({ v: fmt(servers), k: "servers" });
  if (members !== null) facts.push({ v: fmt(members), k: "members" });
  if (story?.commandsRun) facts.push({ v: fmt(story.commandsRun), k: "commands run" });
  facts.push({ v: `${ERAS.length}`, k: "looks so far" });
  return { slides: out, facts: facts.slice(0, 7) };
}

/* ------------------------------------------------------------------ the player */
/** A sliver of silence: played inside the first tap so the browser lets sound start, when no song is known yet. */
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
/** How long a page may sit before "Scroll down" appears. */
const NUDGE_MS = 7_000;
/** How long a page takes to give way to the next (the same second the stylesheet's rc-from-below takes). */
const SLIDE_MS = 1500;
/** A second scroll counts once the page is nearly in place, so a quick reader is not made to wait the whole turn. */
const TURN_GAP_MS = 1100;
/** How long one song takes to fade out (and the next to fade in); the next one starts halfway through. */
const FADE_MS = 1800;
const VOLUME = 0.6;

const readList = (key: string): string[] => { try { const v = JSON.parse(localStorage.getItem(key) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 200) : []; } catch { return []; } };

/** The speaker, drawn the plain way a phone draws it: a cone with one wave when it is on, a cone with a line through it when off. */
function Speaker({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 9.5v5h3.2l4.8 4V5.500l-4.8 4z" />
      {off ? <path d="m16.5 9.5 4 5m0-5-4 5" /> : <path d="M16.2 8.6a5 5 0 0 1 0 6.8" />}
    </svg>
  );
}

/** One page of the story: its moving colours and its words. `leaving` pages stand still while they slide away. */
function Page({ slide, state, dir }: { slide: Slide; state: "in" | "out" | "first"; dir: 1 | -1 }) {
  const tone = TONES[slide.tone];
  return (
    <div className={`rc-page rc-${state}`} data-dir={dir} style={{ "--a": tone[0], "--b": tone[1], "--c": tone[2] } as CSSProperties} aria-hidden={state === "out" || undefined}>
      <div className="rc-bg" data-scene={slide.scene} aria-hidden><i /><i /><i /></div>
      <div className="rc-grain" aria-hidden />
      <Still.Provider value={state === "out"}>
        <section className="rc-slide" data-id={slide.id}>{slide.body}</section>
      </Still.Provider>
    </div>
  );
}

/**
 * The board after the last page (and what a browser that has finished the story opens on): the summary card, then a
 * tile for every part, two rows that slide sideways, with a tick on the parts already seen. A tile opens the story at
 * that part; Replay starts it from the top.
 */
function Hub({ slides, facts, seen, me, onOpen, onReplay, onShare }: { slides: Slide[]; facts: Fact[]; seen: Set<string>; me: string | null; onOpen: (index: number) => void; onReplay: () => void; onShare: () => void }) {
  const parts = slides.map((s, index) => ({ s, index })).filter((x) => x.s.name);
  return (
    <div className="rc-hub">
      <h2 className="rc-hub-title">{me ? "Your recap, part by part" : "The recap, part by part"}</h2>
      <p className="rc-hub-sub">Tap a part to see it again.</p>
      <div className="rc-hub-row" data-noswipe>
        <figure className="rc-sum">
          <button type="button" className="rc-sum-card" onClick={onShare} aria-label="Share the recap">
            <span className="rc-sum-art"><img src="/images/brand/rival-avatar-256.webp?v=1" alt="" /></span>
            <span className="rc-sum-facts">
              {facts.map((f) => <span key={f.k}><b className="rc-w">{f.v}</b><small>{f.k}</small></span>)}
            </span>
            <span className="rc-sum-foot"><img src="/images/brand/rival-avatar-256.webp?v=1" alt="" />rival.cx/?recap=1</span>
          </button>
          <figcaption>{me ? "Your summary" : "In short"}</figcaption>
        </figure>
        <figure className="rc-tiles-wrap">
          <div className="rc-tiles">
            {parts.map(({ s, index }) => {
              const tone = TONES[s.tone];
              return (
                <button key={s.id} type="button" className="rc-tile" onClick={() => onOpen(index)} style={{ "--a": tone[0], "--b": tone[1], "--c": tone[2] } as CSSProperties}>
                  <span className="rc-bg" data-scene={s.scene} aria-hidden><i /><i /><i /></span>
                  <b className="rc-w">{s.name}</b>
                  {seen.has(s.id) ? <small><Check aria-hidden /> Seen</small> : <small>Not seen yet</small>}
                </button>
              );
            })}
          </div>
          <figcaption>Every part</figcaption>
        </figure>
      </div>
      <button type="button" className="rc-btn rc-hub-replay" onClick={onReplay}><RotateCcw aria-hidden /> Replay</button>
    </div>
  );
}

export default function RecapStory({ onClose }: { onClose: () => void }) {
  const { data: session, isFetched: sessionKnown } = useQuery(sessionQuery);
  const { data: recap, isFetched: recapKnown } = useQuery(recapQuery);
  const { data: mine, isFetched: mineKnown } = useQuery({ ...myRecapQuery, enabled: Boolean(session) });
  const { data: stats } = useQuery(statsQuery);
  const ready = sessionKnown && recapKnown && (!session || mineKnown);

  const live = useMemo(
    () => build({ me: session?.user ?? null, guilds: session?.guilds ?? [], story: recap?.story ?? null, mine: mine ?? null, stats: stats ?? null }),
    [session, recap, mine, stats],
  );
  // Fixed at the first tap, so nothing moves under the viewer if something answers late.
  const [deck, setDeck] = useState<{ slides: Slide[]; facts: Fact[] } | null>(null);
  const { slides, facts } = deck ?? live;
  const started = deck !== null;

  // A browser that has been through it once opens on the board.
  const [view, setView] = useState<"story" | "hub">(() => { try { return localStorage.getItem("rival:recap-done") === "1" ? "hub" : "story"; } catch { return "story"; } });
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [leaving, setLeaving] = useState<{ slide: Slide; dir: 1 | -1 } | null>(null);
  const [seen, setSeen] = useState<Set<string>>(() => new Set(readList("rival:recap-parts")));
  const [nudge, setNudge] = useState(false);
  const [muted, setMuted] = useState(() => { try { return localStorage.getItem("rival:recap-muted") === "1"; } catch { return false; } });
  const [opened, setOpened] = useState<Opened | null>(null);
  const slide = slides[Math.min(index, slides.length - 1)]!;
  const last = index >= slides.length - 1;

  /* Moving between pages. Past the last one is the board. */
  const moving = useRef(0);
  const show = useCallback((to: number, way: 1 | -1) => {
    if (to === index) return;
    setLeaving({ slide, dir: way });
    setDir(way);
    setIndex(to);
    turnSong.current(way);
    setNudge(false);
    moving.current = Date.now();
    window.setTimeout(() => setLeaving((was) => (was?.slide === slide ? null : was)), SLIDE_MS);
  }, [index, slide]);
  const finish = useCallback(() => {
    setView("hub");
    setNudge(false);
    try { localStorage.setItem("rival:recap-done", "1"); } catch { /* private mode */ }
  }, []);
  const go = useCallback((step: 1 | -1) => {
    if (!started || view !== "story" || Date.now() - moving.current < TURN_GAP_MS) return;
    if (step === 1 && last) { finish(); return; }
    const to = Math.max(1, Math.min(slides.length - 1, index + step));
    show(to, step);
  }, [started, view, last, finish, slides.length, index, show]);

  /* A part counts as seen once its page has been on screen. */
  useEffect(() => {
    if (!started || view !== "story") return;
    setSeen((was) => {
      // The part a page belongs to: its own name, or the nearest named page before it.
      let at = index;
      while (at > 0 && !slides[at]?.name) at -= 1;
      const id = slides[at]?.name ? slides[at]!.id : null;
      if (!id || was.has(id)) return was;
      const next = new Set(was).add(id);
      try { localStorage.setItem("rival:recap-parts", JSON.stringify([...next])); } catch { /* private mode */ }
      return next;
    });
  }, [started, view, index, slides]);

  /* "Scroll down", for someone who has stayed on a page a while. */
  useEffect(() => {
    if (!started || view !== "story") return;
    const timer = window.setTimeout(() => setNudge(true), NUDGE_MS);
    return () => window.clearTimeout(timer);
  }, [started, view, index]);

  /* Sound (hesis, 14:35 on 2026-12-05: "each time you swipe on the recap it changes song, and make them smoother like
     fade into each other"). Every page turn moves to the next song (back a song when going back), and a song that
     runs out moves on too. Two players take turns: the old song fades out and the new one comes in halfway through.
     iPhones don't let a page set the volume, so there the old song stops and the new one starts. */
  const songs: RecapSong[] = recap?.songs ?? [];
  const decks = useRef<HTMLAudioElement[]>([]);
  const onAir = useRef(0);
  const sound = { get current() { return decks.current[onAir.current] ?? null; } };
  const [track, setTrack] = useState(0);
  const trackNow = useRef(0);
  const [playing, setPlaying] = useState(false);
  const songsNow = useRef(songs);
  songsNow.current = songs;
  const failed = useRef(0);
  const ramps = useRef(new WeakMap<HTMLAudioElement, number>());
  const ramp = useCallback((a: HTMLAudioElement, to: number, then?: () => void) => {
    const was = ramps.current.get(a);
    if (was) cancelAnimationFrame(was);
    const from = a.volume;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / FADE_MS);
      const eased = k * k * (3 - 2 * k);
      try { a.volume = Math.max(0, Math.min(1, from + (to - from) * eased)); } catch { /* fixed volume */ }
      if (k < 1) ramps.current.set(a, requestAnimationFrame(step));
      else { ramps.current.delete(a); then?.(); }
    };
    ramps.current.set(a, requestAnimationFrame(step));
  }, []);
  /** Moves to song `n`: the old song fades out, and halfway through its fade the new one starts and fades in, so the two
      never play over each other at full volume (hesis, 14:41). Where the volume can't be changed (iPhones), the old
      song stops at that halfway point instead and the new one starts. */
  const startNext = useRef(0);
  const fixedVolume = useRef(false);
  const crossTo = useCallback((n: number) => {
    const list = songsNow.current;
    if (!list.length || decks.current.length < 2) return;
    const at = ((n % list.length) + list.length) % list.length;
    window.clearTimeout(startNext.current);
    const old = decks.current[onAir.current]!;
    onAir.current = 1 - onAir.current;
    const next = decks.current[onAir.current]!;
    trackNow.current = at;
    setTrack(at);
    const was = ramps.current.get(next);
    if (was) cancelAnimationFrame(was);
    next.pause();
    next.src = list[at]!.preview;
    next.load();
    try { next.volume = 0; } catch { /* fixed volume */ }
    if (fixedVolume.current) {
      startNext.current = window.setTimeout(() => { old.pause(); void next.play().catch(() => undefined); }, FADE_MS / 2);
      return;
    }
    ramp(old, 0, () => { if (decks.current[onAir.current] !== old) old.pause(); });
    startNext.current = window.setTimeout(() => {
      if (decks.current[onAir.current] !== next) return;
      void next.play().catch(() => undefined);
      ramp(next, VOLUME);
    }, FADE_MS / 2);
  }, [ramp]);
  const turnSong = useRef<(way: 1 | -1) => void>(() => undefined);
  turnSong.current = (way) => crossTo(trackNow.current + way);
  const wake = useCallback(() => {
    if (decks.current.length) return;
    const make = () => {
      const a = new Audio();
      a.preload = "auto";
      a.muted = muted;
      try { a.volume = VOLUME; } catch { /* fixed volume */ }
      const mine = () => decks.current[onAir.current] === a;
      a.onplaying = () => { if (!mine()) return; failed.current = 0; setPlaying(a.src !== SILENCE); };
      a.onpause = () => { if (mine()) setPlaying(false); };
      a.onended = () => { if (mine() && a.src !== SILENCE) crossTo(trackNow.current + 1); };
      // A preview that won't load (its link has run out): on to the next, unless none of them will.
      a.onerror = () => { if (!mine() || a.src === SILENCE) return; setPlaying(false); failed.current += 1; if (failed.current <= songsNow.current.length) crossTo(trackNow.current + 1); };
      return a;
    };
    const [a, b] = [make(), make()];
    decks.current = [a, b];
    // iPhones keep every page at full volume and ignore what it asks for.
    try { b.volume = 0.31; fixedVolume.current = Math.abs(b.volume - 0.31) > 0.01; b.volume = VOLUME; } catch { fixedVolume.current = true; }
    onAir.current = 0;
    a.src = songsNow.current[0]?.preview ?? SILENCE;
    void a.play().catch(() => undefined);
    // The second player is woken inside the same tap, so it may play later without one.
    b.src = SILENCE;
    void b.play().then(() => b.pause()).catch(() => undefined);
    // The site's own music player goes quiet for this.
    window.dispatchEvent(new Event("bounty:hush"));
  }, [muted, crossTo]);
  // Songs that arrive after the first tap (the first player was woken on silence).
  useEffect(() => {
    const a = sound.current;
    const first = songs[0];
    if (!started || !a || !first || a.src !== SILENCE) return;
    a.src = first.preview;
    void a.play().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, songs]);
  useEffect(() => {
    for (const a of decks.current) a.muted = muted;
    try { localStorage.setItem("rival:recap-muted", muted ? "1" : "0"); } catch { /* private mode */ }
  }, [muted]);
  useEffect(() => () => { for (const a of decks.current) { a.pause(); a.removeAttribute("src"); a.load(); } }, []);
  useEffect(() => {
    const seenNow = () => {
      const a = sound.current;
      if (!a || !started) return;
      if (document.visibilityState === "hidden") a.pause(); else if (a.src !== SILENCE) void a.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", seenNow);
    return () => document.removeEventListener("visibilitychange", seenNow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  /* Starting: from the first screen, from Replay, or from a tile on the board. The first of these in a visit is also
     when this person is counted as having opened the recap. */
  const count = useServerFn(openRecap);
  const counted = useRef(false);
  // Everyone the recap is shown to is counted, as soon as it opens, whether or not they press Play (hesis, 13:21 on
  // 2026-12-05: "make it so it counts absolutely everyone who has seen it on the website"). Before this only Play was
  // counted, which missed everyone who opened it on their first visit and closed it. Still one per person: the bot
  // keeps one row per login or browser.
  useEffect(() => {
    if (counted.current) return;
    counted.current = true;
    void count().then((got) => { if (got) setOpened(got); }).catch(() => { counted.current = false; });
  }, [count]);
  const begin = (at: number) => {
    if (!ready) return;
    const fixed = deck ?? live;
    if (!deck) setDeck(fixed);
    wake();
    if (!counted.current) {
      counted.current = true;
      void count().then((got) => { if (got) setOpened(got); }).catch(() => undefined);
    }
    const from = view === "story" ? slide : null;
    setLeaving(from ? { slide: from, dir: 1 } : null);
    if (from) window.setTimeout(() => setLeaving((was) => (was?.slide === from ? null : was)), SLIDE_MS);
    moving.current = Date.now();
    setDir(1);
    setIndex(Math.max(1, Math.min(fixed.slides.length - 1, at)));
    setNudge(false);
    setView("story");
  };
  const share = async () => {
    const url = `${window.location.origin}/?recap=1`;
    try {
      if (navigator.share) await navigator.share({ title: "rival Recap", text: "The story of rival so far.", url });
      else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
    } catch { /* closed the share sheet */ }
  };

  /* Keys and the wheel, and the page behind stays still while this is open. */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (view === "hub") return;
      else if (!started) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); begin(1); } }
      else if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") { e.preventDefault(); go(1); }
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(-1); }
    };
    window.addEventListener("keydown", key);
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); root.style.overflow = was; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, view, go, onClose, ready, live]);
  // One page for one flick of the wheel, however long a trackpad keeps coasting afterwards.
  const wheelAt = useRef(0);
  const wheelUsed = useRef(false);
  const wheel = (e: RWheelEvent<HTMLDivElement>) => {
    const now = Date.now();
    if (now - wheelAt.current > 160) wheelUsed.current = false;
    wheelAt.current = now;
    if (wheelUsed.current || Math.abs(e.deltaY) < 12) return;
    wheelUsed.current = true;
    go(e.deltaY > 0 ? 1 : -1);
  };

  /* A finger: up for the next page (the way a page scrolls down), down for the one before. */
  const press = useRef<{ y: number } | null>(null);
  const down = (e: RPointerEvent<HTMLDivElement>) => { press.current = (e.target as HTMLElement).closest("button, a, [data-act]") ? null : { y: e.clientY }; };
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    const moved = e.clientY - p.y;
    if (moved < -44) go(1); else if (moved > 44) go(-1);
    else if (Math.abs(moved) < 8 && started) setNudge(true);
  };

  return (
    <div className="rc" role="dialog" aria-modal="true" aria-label="rival Recap">
      <div className="rc-stage" data-view={view} onPointerDown={view === "story" ? down : undefined} onPointerUp={view === "story" ? up : undefined} onPointerCancel={() => { press.current = null; }} onWheel={view === "story" ? wheel : undefined}>
        <OpenedCount.Provider value={opened}>
          {view === "story" && leaving && <Page key={`out-${leaving.slide.id}`} slide={leaving.slide} state="out" dir={leaving.dir} />}
          {view === "story" && <Page key={slide.id} slide={slide} state={started && index > 0 ? "in" : "first"} dir={dir} />}
        </OpenedCount.Provider>

        <div className="rc-top">
          <button type="button" className="rc-round" onClick={onClose} aria-label="Close the recap"><ChevronLeft aria-hidden /></button>
          {/* The song's name used to show here; hesis took it off (14:41 on 2026-12-05). */}
          <span className="rc-brand"><img src="/images/brand/rival-avatar-256.webp?v=1" alt="" /></span>
          <button type="button" className="rc-round" onClick={() => setMuted(!muted)} aria-label={muted ? "Turn the sound on" : "Turn the sound off"} aria-pressed={!muted}><Speaker off={muted} /></button>
        </div>

        {view === "hub" ? (
          ready
            ? <Hub slides={slides} facts={facts} seen={seen} me={session?.user ? (session.user.global_name || session.user.username) : null} onOpen={begin} onReplay={() => begin(1)} onShare={share} />
            : <div className="rc-hub"><p className="rc-hub-wait">Getting it ready…</p></div>
        ) : !started ? (
          <div className="rc-foot rc-foot-first">
            <button type="button" className="rc-btn rc-go" onClick={() => begin(1)} disabled={!ready}>
              {ready ? <><Play aria-hidden fill="currentColor" /> Play it</> : "Getting it ready…"}
            </button>
            <p className="rc-hint">With sound. Scroll down through it at your own pace.</p>
          </div>
        ) : (
          <div className="rc-foot rc-foot-page">
            <span aria-hidden />
            <button type="button" className="rc-next" data-nudge={nudge || undefined} onClick={() => go(1)} aria-label={last ? "See every part" : "Next"}>
              <small key={nudge ? "nudge" : "plain"}>{nudge ? "Scroll down" : last ? "See it all" : "Next"}</small>
              <span className="rc-round rc-round-line"><ArrowDown aria-hidden /></span>
            </button>
            <button type="button" className="rc-round rc-share" onClick={share} aria-label="Share the recap"><Share aria-hidden /></button>
          </div>
        )}
      </div>
    </div>
  );
}
