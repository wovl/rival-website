import { PREMIUM_ON, cutText, mentions } from "@/lib/premium-switch";
import { createFileRoute } from "@tanstack/react-router";
import {
  Bot,
  Brain,
  Check,
  Coins,
  Copy,
  Crown,
  Gamepad2,
  Gift,
  HeartHandshake,
  Image as ImageIcon,
  Info,
  Layers,
  Music2,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  Terminal,
  Ticket,
  Volume2,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import data from "@/data/commands.json";
import { PREFIX } from "@/lib/site";
import { Empty } from "@/components/g";
import { tone } from "@/components/rival-home";

// The command list (cq-* styles, the last block of styles.css; cm-arg kept from an earlier version). Its shape since
// 01:31 on 2026-11-26, after hesis sent evict.bot's commands page ("take inspiration… ours is compact", then "roomier,
// like evict's"): a centred top with the count, the search, a Slash/Prefix switch, every category as a pill in one
// row with its icon and count, and one roomy card per command (name, what it does, how to type it, its category).
// The arrangement is taken; the words, colours, icons and every command are rival's own.
// Since 2026-11-28 (hesis sent greed's commands page: "make the entire website look like this"): a tile and a large
// left-aligned title, the search with a "/" key, a rule, Prefix and Slash as two cards with their counts, the category
// as one select that opens a sheet from the bottom (CategorySheet), and the chosen category's name and line above the
// cards. Words, data and colours are still rival's.
// Since 02:26 on 2026-11-28 (hesis sent bleed.bot's commands page: "I want it to look like this"): a round tile, a large
// "Commands" and a square search button with its word above it on the right (the field opens under the top), the
// categories as one rounded strip of tabs with their icon, lower-case name and count that scrolls sideways, and one
// card per command: its name, a copy button, what it does, then "arguments" and "permissions" under a line. Prefix and
// Slash stay as a small switch under the top. Words, data and colours are rival's.

type Cmd = { n: string; m: string; s: boolean; d: string; u?: string | null; p: boolean; pr?: boolean; sn?: string | null; a?: string[] };
// While Premium is off its own commands are not listed, and no other command's line names it.
const COMMANDS = PREMIUM_ON ? (data as Cmd[]) : (data as Cmd[])
  .filter((c) => c.n.split(" ")[0] !== "premium")
  .map((c): Cmd => ({ ...c, d: cutText(c.d), ...(c.u ? { u: cutText(c.u) } : {}), ...(c.a ? { a: c.a.filter((x) => !mentions(x)) } : {}) }))
  .filter((c) => c.d !== "" && !mentions(c.d));

const CATS: Record<string, { icon: LucideIcon; label: string }> = {
  Server: { icon: Wrench, label: "Server" },
  Security: { icon: ShieldAlert, label: "Security" },
  Moderation: { icon: Shield, label: "Moderation" },
  Music: { icon: Music2, label: "Music" },
  VoiceMaster: { icon: Volume2, label: "VoiceMaster" },
  Tickets: { icon: Ticket, label: "Tickets" },
  Roles: { icon: Sparkles, label: "Roles" },
  Giveaways: { icon: Gift, label: "Giveaways" },
  Lookups: { icon: Info, label: "Lookups" },
  LastFM: { icon: Music2, label: "Last.fm" },
  AI: { icon: Brain, label: "AI" },
  Fun: { icon: Gamepad2, label: "Fun" },
  Media: { icon: ImageIcon, label: "Media" },
  Roleplay: { icon: HeartHandshake, label: "Roleplay" },
  Economy: { icon: Coins, label: "Economy" },
  Tools: { icon: Terminal, label: "Tools" },
  // While Premium is off its commands that stay (pro, botprofile) sit under "Pro tools". This entry was missing
  // from 2026-11-27 00:38 to 11:30: the cards read an icon that was not there and the whole page failed to draw.
  ...(PREMIUM_ON ? { Premium: { icon: Crown, label: "Premium" } } : { "Pro tools": { icon: Sparkles, label: "Pro tools" } }),
  Bot: { icon: Bot, label: "Bot" },
};
const ORDER = Object.keys(CATS);
/** One line under the chosen category's name (rival's own words). */
const CAT_LINE: Record<string, string> = {
  all: "Every command rival has, in every category.",
  starred: "The commands you starred, kept in this browser.",
  Server: "Welcome messages, levels, logs, feeds and the rest of running a server.",
  Security: "Antinuke, antiraid, backups and the checks that keep a server standing.",
  Moderation: "Bans, timeouts, warnings, cases and cleaning up chat.",
  Music: "Play, queue and control music in voice, with lyrics.",
  VoiceMaster: "Temporary voice channels that members make and run themselves.",
  Tickets: "Private support channels with panels, topics and transcripts.",
  Roles: "Reaction roles, autoroles, vanity rewards, booster roles and Roblox verification.",
  Giveaways: "Start, run and reroll giveaways.",
  Lookups: "Look up users, servers, roles and more.",
  LastFM: "What you and your friends are listening to, from Last.fm.",
  AI: "Ask questions, describe pictures and chat with characters.",
  Fun: "Games and small things to do in chat.",
  Media: "Pictures, banners, profile pictures and generators.",
  Roleplay: "Hugs, pats and everything in between.",
  Economy: "Coins, work, gambling and the shop.",
  Tools: "Calculators, converters, translators and other helpers.",
  "Pro tools": "Tools for how rival looks and works in your server.",
  Premium: "Extras for servers with Premium.",
  Bot: "About rival itself: help, ping, invite and changes.",
};

// commands.json carries the bot's own modules, and "Utility" there is half the bot. A command's first
// word says more, so these sort it finer; anything not listed keeps its module's category.
const BY_ROOT: Record<string, string> = Object.fromEntries(([
  ["Security", "antinuke antiraid honeypot roleguard backup verification websecurity"],
  ["Server", "welcome goodbye boostmsg pingonjoin leveling clownboard starboard log feed counters sticky tag birthday suggestion suggest activity stats bumpreminder invites inviterewards webhook settings alias prefix embedcolor embed say pin unpin topic steal snipe leaderboard rank remind afk"],
  ["Tools", "measure text math calc hash dev font date color health unit fake password tools qr translate image"],
  ["Music", "music play"],
  ["AI", "ai"],
  [PREMIUM_ON ? "Premium" : "Pro tools", PREMIUM_ON ? "pro premium botprofile" : "pro botprofile"],
  ["Bot", "bot commands changelog invite help ping"],
  ["Roles", "verify update account binds denylist updateall"],
  ["Media", "kaomoji media generate banners pfps username"],
] as const).flatMap(([cat, roots]) => roots.split(" ").map((root) => [root, cat])));
const BY_MODULE: Record<string, string> = { Utility: "Server", Aesthetic: "Roles" };
// Never a category the tabs do not have: a card with no category takes the whole page down.
const categoryOf = (c: Cmd) => {
  const cat = BY_ROOT[c.n.split(" ")[0]!] ?? BY_MODULE[c.m] ?? c.m;
  return CATS[cat] ? cat : "Server";
};

type Arg = { name: string; required: boolean };
type Item = Cmd & { cat: string; args: Arg[]; slash: string | null; parent: string | null; hay: string };
const ITEMS: Item[] = COMMANDS.map((c) => {
  const words = c.n.split(" ");
  return {
    ...c,
    cat: categoryOf(c),
    args: [...(c.u ?? "").matchAll(/([<[])([^>\]]+)[>\]]/g)].map((m) => ({ name: m[2]!.trim(), required: m[1] === "<" })),
    slash: c.s ? (c.sn ?? c.n).replace(/ run$/, "") : null,
    parent: words.length > 1 ? words.slice(0, -1).join(" ") : null,
    hay: `${c.n} ${c.sn ?? ""} ${c.d} ${(c.a ?? []).join(" ")}`.toLowerCase(),
  };
});
// "All" reads in the tabs' order (the sort keeps each category's own order).
ITEMS.sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat));
const PAGE = 36;
const FAVS = "bounty:cmd-favs";

export const Route = createFileRoute("/commands")({
  head: () => ({
    meta: [
      { title: "Commands — rival" },
      { name: "description", content: "View and search every one of rival's slash and prefix commands." },
      { property: "og:title", content: "Commands — rival" },
      { property: "og:description", content: "View and search every one of rival's commands." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Commands,
});

function Commands() {
  const [kind, setKind] = useState<"prefix" | "slash">("prefix");
  // "all", "starred", or one of the categories.
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [favs, setFavs] = useState<Set<string>>(() => new Set());
  const [limit, setLimit] = useState(PAGE);
  const search = useRef<HTMLInputElement>(null);
  const [finding, setFinding] = useState(false);
  const more = useRef<HTMLDivElement>(null);

  // Favourites stay in this browser. Read after the page is up, so the server's copy and the browser's match.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FAVS) ?? "[]");
      if (Array.isArray(saved)) setFavs(new Set(saved.filter((x) => typeof x === "string").slice(0, 500)));
    } catch { /* no saved favourites */ }
  }, []);
  const toggleFav = useCallback((name: string) => {
    setFavs((old) => {
      const next = new Set(old);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      try { localStorage.setItem(FAVS, JSON.stringify([...next])); } catch { /* private mode */ }
      return next;
    });
  }, []);

  const query = q.toLowerCase().trim();
  // Everything the type and the search leave; the categories count and split this.
  const pool = useMemo(() => ITEMS.filter((c) => (kind === "prefix" || c.s) && (!query || c.hay.includes(query))), [kind, query]);
  const counts = useMemo(() => pool.reduce<Record<string, number>>((all, c) => { all[c.cat] = (all[c.cat] ?? 0) + 1; return all; }, {}), [pool]);
  const starred = useMemo(() => pool.filter((c) => favs.has(c.n)), [pool, favs]);
  const shown = useMemo(() => (cat === "all" ? pool : cat === "starred" ? starred : pool.filter((c) => c.cat === cat)), [pool, starred, cat]);
  const options: Option[] = useMemo(() => [
    { id: "all", label: "All commands", icon: Layers, count: pool.length },
    { id: "starred", label: "Starred", icon: Star, count: starred.length },
    ...ORDER.filter((key) => counts[key] || key === cat).map((key) => ({ id: key, label: CATS[key]!.label, icon: CATS[key]!.icon, count: counts[key] ?? 0 })),
  ], [pool.length, starred.length, counts, cat]);
  const current = options.find((o) => o.id === cat) ?? options[0]!;

  useEffect(() => { setLimit(PAGE); }, [kind, cat, query]);
  // More rows as the end of the list comes near: 2,000 at once would be slow on a phone.
  useEffect(() => {
    const el = more.current;
    if (!el || limit >= shown.length) return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setLimit((n) => n + PAGE); }, { rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [limit, shown.length]);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(target.tagName)) {
        event.preventDefault();
        setFinding(true);
        window.setTimeout(() => search.current?.focus(), 30);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const sym = kind === "slash" ? "/" : PREFIX;
  const tabs = useRef<HTMLDivElement>(null);
  // Keep the chosen tab in view inside its own strip (never by scrolling the page).
  useEffect(() => {
    const strip = tabs.current;
    const on = strip?.querySelector<HTMLElement>("[data-on]");
    if (!strip || !on) return;
    const left = on.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [cat]);
  return (
    <main className="rl-wrap cq bc pb-24" style={{ paddingTop: 8 }}>
      {/* Since 2026-12-04 (the RIVAL block): the bar above already says "Commands", so the page opens on the search
          field, then Prefix and Slash and every category as pill tabs; with nothing chosen and nothing typed, the
          categories are also coloured tiles to browse, two across. */}
      <label className="rl-search">
        <Search aria-hidden />
        <input
          ref={search}
          value={q}
          onChange={(event) => { if (!q.trim() && event.target.value.trim()) setCat("all"); setQ(event.target.value); }}
          placeholder={`Search ${(kind === "slash" ? ITEMS.filter((c) => c.s).length : ITEMS.length).toLocaleString()} commands`}
          aria-label="Search commands"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        {q && <button type="button" aria-label="Clear the search" onClick={() => { setQ(""); search.current?.focus(); }}><X /></button>}
      </label>

      <div ref={tabs} className="rl-chips" role="tablist" aria-label="Command type and category" data-noswipe="" style={{ marginTop: 14 }}>
        {(["prefix", "slash"] as const).map((id) => (
          <button key={id} type="button" role="tab" aria-selected={kind === id} className="rl-chip rl-chip-line" data-on={kind === id || undefined} onClick={() => setKind(id)}>
            {id === "prefix" ? "Prefix" : "Slash"} <small>{(id === "slash" ? ITEMS.filter((c) => c.s).length : ITEMS.length).toLocaleString()}</small>
          </button>
        ))}
        <i className="rl-chip-rule" aria-hidden />
        {options.filter((o) => o.id !== "starred" || o.count > 0 || cat === "starred").map((o) => (
          <button key={o.id} type="button" role="tab" aria-selected={o.id === cat} className="rl-chip" data-on={o.id === cat || undefined} onClick={() => setCat(o.id)}>
            <o.icon aria-hidden />{o.id === "all" ? "All" : o.label} <small>{o.count.toLocaleString()}</small>
          </button>
        ))}
      </div>
      {query && <p className="rl-found" aria-live="polite">{shown.length.toLocaleString()} {shown.length === 1 ? "match" : "matches"}</p>}

      {cat === "all" && !query && (
        <section className="rl-sec" style={{ marginTop: 22 }} aria-labelledby="bc-browse">
          <div className="rl-sec-head"><h2 id="bc-browse">Browse all</h2></div>
          <div className="rl-tiles">
            {options.filter((o) => o.id !== "all" && o.id !== "starred" && o.count > 0).map((o, i) => (
              <button key={o.id} type="button" className="rl-tile" style={{ "--c": tone(i) } as React.CSSProperties} onClick={() => { setCat(o.id); window.scrollTo({ top: 0 }); }}>
                <b>{o.label}</b><small>{o.count.toLocaleString()} commands</small><i aria-hidden><o.icon /></i>
              </button>
            ))}
          </div>
          <div className="rl-sec-head" style={{ marginTop: 36, marginBottom: 0 }}><h2>Every command</h2></div>
        </section>
      )}

      <div key={`${kind}:${cat}`} className="bc-list cm-swap">
        {shown.slice(0, limit).map((c) => <Card key={c.n} c={c} sym={sym} fav={favs.has(c.n)} onFav={toggleFav} />)}
      </div>
      {limit < shown.length && <div ref={more} className="h-10" aria-hidden />}
      {shown.length === 0 && (
        <Empty
          icon={cat === "starred" && !query ? Star : Search}
          title={cat === "starred" && !favs.size ? "No starred commands yet" : "Nothing found"}
          text={cat === "starred" && !favs.size ? "Press the star on a command to keep it here." : cat !== "all" && pool.length ? `Nothing in ${current.label}, but ${pool.length.toLocaleString()} elsewhere.` : "No commands match that. Try a shorter word."}
        >
          {cat !== "all" && pool.length > 0 && <button type="button" className="g-btn g-btn-dark" onClick={() => setCat("all")}>Look in every category</button>}
        </Empty>
      )}
    </main>
  );
}

type Option = { id: string; label: string; icon: LucideIcon; count: number };

/** One command as a card, after bleed's: its name, star and copy on top, what it does, then under a line what it takes
 * (each argument as a chip, dashed when optional) and whether it needs a permission. The bot's list only says whether a
 * permission is needed, not which, so that is what is said; a command without the mark may still be owner-only. */
const Card = memo(function Card({ c, sym, fav, onFav }: { c: Item; sym: string; fav: boolean; onFav: (name: string) => void }) {
  const [copied, setCopied] = useState(false);
  const slash = sym === "/";
  const name = slash ? c.slash ?? c.n : c.n;
  const copy = () => {
    void navigator.clipboard?.writeText(`${sym}${name}`).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1300);
  };
  return (
    <article className="bc-card">
      <div className="bc-card-top">
        <h2 className="bc-name">{slash && <span>/</span>}{name}</h2>
        {PREMIUM_ON && c.pr && <span className="cq-pro"><Crown aria-hidden />Premium</span>}
        <button type="button" className="bc-icon" data-on={fav || undefined} aria-pressed={fav} aria-label={fav ? "Unstar" : "Star"} onClick={() => onFav(c.n)}><Star /></button>
        <button type="button" className="bc-icon" onClick={copy} aria-label={copied ? "Copied" : `Copy ${sym}${name}`} title="Copy">{copied ? <Check /> : <Copy />}</button>
      </div>
      <p className="bc-desc">{c.d}</p>
      <dl className="bc-facts">
        <dt>arguments</dt>
        <dd>{c.args.length ? c.args.map((arg, i) => <span key={i} className="cm-arg" data-optional={!arg.required || undefined}>{arg.name}</span>) : "none"}</dd>
        <dt>permissions</dt>
        <dd>{c.p ? "needs a permission" : "none"}</dd>
        {!slash && c.a && c.a.length > 0 && <><dt>aliases</dt><dd className="bc-alias">{c.a.slice(0, 4).join(", ")}</dd></>}
      </dl>
    </article>
  );
});
