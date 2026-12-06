// The homepage since 2026-12-04 (the RIVAL block in styles.css). hesis renamed rival to rival and sent a recording of
// Spotify's phone app: "copy what you see and what can be implemented… clean, professional". What is taken is the
// arrangement: artwork over a wash of its colour with the name in heavy letters and the buttons under it, pill tabs
// that pick what the page shows, shortcut tiles two across, rows of square cards that scroll sideways, coloured tiles
// with a tilted picture in the corner, a card of live numbers, and rows in rounded cards. The words, the numbers (all
// live or counted, none typed in) and the colours are rival's.
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Activity, BookOpen, ChevronRight, Clapperboard, Coins, Compass, Gamepad2, Gift, Hand, LayoutDashboard, Megaphone, Mic, Music2, PenLine, Play, Plus,
  ScrollText, Search, Server, Shield, ShieldAlert, Sparkles, Star, Tags, Terminal, Ticket, TrendingUp, Trophy, Users, Bot, type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { DiscordIcon } from "@/components/icons";
import { HeroDemo } from "@/components/hero-demo";
import { UpdateArt } from "@/components/update-art";
import { RecapCard } from "@/components/recap-host";
import { FAQ } from "@/components/home-plans";
import { AVATAR } from "@/components/site-shell";
import { UPDATES } from "@/lib/changelog";
import type { Stats } from "@/lib/discord.functions";
import { reviewsQuery } from "@/lib/queries";
import { INVITE_URL, SUPPORT_URL, fmt, guildIcon } from "@/lib/site";

/** Deep colours that sit well beside the teal; each tile or cover takes one by its place in the list. */
export const TONES = ["#0f766e", "#b4235a", "#1d4ed8", "#7c3aed", "#c2410c", "#15803d", "#0e7490", "#a16207", "#4338ca", "#b91c1c", "#0369a1", "#6d28d9", "#047857", "#9d174d", "#92400e", "#3f6212"];
export const tone = (i: number) => TONES[((i % TONES.length) + TONES.length) % TONES.length]!;
const wash = (c: string) => `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 55%, #000))`;

export const shortDate = (d: string) => {
  const t = new Date(`${d}T12:00:00Z`);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
};

const SHORTCUTS: { to: "/commands" | "/dashboard" | "/docs" | "/changelog" | "/discover" | "/embed" | "/leaderboards" | "/status"; label: string; icon: LucideIcon }[] = [
  { to: "/commands", label: "Commands", icon: Terminal },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/docs", label: "Docs", icon: BookOpen },
  { to: "/changelog", label: "Updates", icon: Megaphone },
  { to: "/discover", label: "Discover servers", icon: Compass },
  { to: "/embed", label: "Embed builder", icon: PenLine },
  { to: "/leaderboards", label: "Leaderboards", icon: Trophy },
  { to: "/status", label: "Status", icon: Activity },
];

/** What rival does, each with the docs page that explains it. */
const FEATURES: { slug: string; name: string; line: string; icon: LucideIcon }[] = [
  { slug: "moderation", name: "Moderation", line: "Bans, timeouts and cases", icon: Shield },
  { slug: "security", name: "Security", line: "Antinuke and antiraid", icon: ShieldAlert },
  { slug: "music", name: "Music", line: "Play in any voice channel", icon: Music2 },
  { slug: "voicemaster", name: "VoiceMaster", line: "Join-to-create channels", icon: Mic },
  { slug: "tickets", name: "Tickets", line: "Panels and transcripts", icon: Ticket },
  { slug: "leveling", name: "Levels", line: "XP and level roles", icon: TrendingUp },
  { slug: "automod", name: "AutoMod", line: "Filters for spam and links", icon: Bot },
  { slug: "welcome", name: "Welcome", line: "Greet new members", icon: Hand },
  { slug: "giveaways", name: "Giveaways", line: "Timed, with requirements", icon: Gift },
  { slug: "logging", name: "Logging", line: "What happened, and who", icon: ScrollText },
  { slug: "roles", name: "Reaction roles", line: "Roles from buttons", icon: Tags },
  { slug: "roblox-verification", name: "Roblox", line: "Roles from groups and ranks", icon: Gamepad2 },
  { slug: "ai", name: "AI", line: "Ask, describe and build", icon: Sparkles },
  { slug: "economy", name: "Economy", line: "Cash, shops and games", icon: Coins },
  { slug: "lookups", name: "Lookups", line: "Socials, games and more", icon: Search },
  { slug: "starboard", name: "Starboard", line: "Keep the best messages", icon: Star },
  { slug: "cinema", name: "Cinema", line: "Watch together", icon: Clapperboard },
  { slug: "embeds", name: "Embeds", line: "Design your own messages", icon: PenLine },
];

type Tab = "all" | "features" | "updates" | "numbers" | "questions";
const TABS: [Tab, string][] = [["all", "All"], ["numbers", "Numbers"], ["questions", "Questions"], ["features", "Features"], ["updates", "Updates"]];

export function RivalHome({ data }: { data: Stats }) {
  const [tab, setTab] = useState<Tab>("all");
  const show = (t: Tab) => tab === "all" || tab === t;
  const { data: reviews = [] } = useQuery(reviewsQuery);
  const shardsUp = data.shards.filter((s) => s.ok).length;
  return (
    <main>
      {/* The top, laid out like an artist's page in a music app (hesis, 2026-12-04: "the hero seems a bit basic, make it
          cooler"): rival's picture fills the top edge to edge, a blurred copy of it glows behind on wide screens, the name
          sits large over its foot, then the live counts and the ways in. */}
      <section className="rl-hero">
        <div className="rl-hero-bg" aria-hidden>
          <img className="rl-hero-blur" src="/images/brand/rival-avatar-256.webp?v=1" alt="" />
          <img className="rl-hero-photo" src="/images/brand/rival-avatar.png?v=1" alt="" width={512} height={512} />
        </div>
        <div className="rl-hero-in">
          <span className="rl-hero-kind"><BadgeCheck aria-hidden /> Verified Discord bot</span>
          <h1>rival</h1>
          <p className="rl-hero-meta">
            {data.servers !== null && <span><b>{fmt(data.servers)}</b> servers</span>}
            {data.users !== null && <span><b>{fmt(data.users)}</b> members</span>}
            <span><b>{fmt(data.commands)}</b> commands</span>
          </p>
        </div>
      </section>
      <div className="rl-hero-bar">
        <p className="rl-hero-sub">Moderation, security, music, tickets and levels in one bot, set up in minutes and run from one dashboard.</p>
        <div className="rl-hero-actions">
          <Link to="/dashboard" className="rl-btn rl-btn-line">Dashboard</Link>
          <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="rl-round rl-round-line" aria-label="rival's support server"><DiscordIcon aria-hidden className="size-[18px]" /></a>
          <a href={INVITE_URL} className="rl-hero-add" aria-label="Add rival to Discord"><Plus aria-hidden strokeWidth={2.6} /><span>Add to Discord</span></a>
        </div>
      </div>

      <div className="rl-wrap">
        <RecapCard servers={data.servers} />
        <div className="rl-chips" role="tablist" aria-label="What to show" style={{ marginTop: 14 }}>
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className="rl-chip" data-on={tab === id || undefined} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>

        {show("numbers") && (
          <section className="rl-sec" aria-labelledby="rl-now">
            <div className="rl-sec-head"><div><h2 id="rl-now">rival right now</h2><p>Read from Discord, a few seconds ago.</p></div><Link to="/stats">Live stats</Link></div>
            <div className="rl-stats">
              <div className="rl-stat"><span>Servers <Server aria-hidden /></span><b>{fmt(data.servers)}</b><small>run rival today</small></div>
              <div className="rl-stat"><span>Members <Users aria-hidden /></span><b>{fmt(data.users)}</b><small>across those servers</small></div>
              <div className="rl-stat"><span>Commands <Terminal aria-hidden /></span><b>{fmt(data.commands)}</b><small>typed or slash</small></div>
              <div className="rl-stat"><span>Shards <Activity aria-hidden /></span><b>{data.shards.length ? `${shardsUp}/${data.shards.length}` : "—"}</b><small>{data.shards.length ? (shardsUp === data.shards.length ? "all answering" : "answering") : "checking"}</small></div>
            </div>
          </section>
        )}

        {show("numbers") && data.top.length > 0 && (
          <section className="rl-sec" aria-labelledby="rl-servers">
            <div className="rl-sec-head"><h2 id="rl-servers">Servers running rival</h2><Link to="/discover">Show all</Link></div>
            <div className="rl-row">
              {data.top.slice(0, 12).map((g) => {
                const icon = guildIcon(g.id, g.icon, 256);
                return (
                  <Link key={g.id} to="/discover/$serverId" params={{ serverId: g.id }} className="rl-card rl-card-round">
                    <span className="rl-card-art">{icon ? <img src={icon} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <b>{g.name.trim().charAt(0).toUpperCase()}</b>}</span>
                    <h3>{g.name}</h3>
                    <p>{fmt(g.members)} members</p>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {show("numbers") && reviews.length > 0 && (
          <section className="rl-sec" aria-labelledby="rl-said">
            <div className="rl-sec-head"><div><h2 id="rl-said">What servers say</h2><p>In their own words.</p></div></div>
            <div className="rl-row">
              {reviews.map((r, k) => (
                <figure key={`${r.name}-${k}`} className="rl-quote">
                  <blockquote>{r.text}</blockquote>
                  <figcaption>
                    {r.icon ? <img src={r.icon} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <span aria-hidden>{r.name.trim().charAt(0).toUpperCase()}</span>}
                    <div><b>{r.name}</b><small>{fmt(r.members)} members</small></div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {show("questions") && (
          <section className="rl-sec" aria-labelledby="rl-faq">
            <div className="rl-sec-head"><h2 id="rl-faq">Questions</h2><Link to="/docs/$slug" params={{ slug: "faq" }}>More answers</Link></div>
            <div className="rl-box">
              {FAQ.map(([q, a]) => (
                <details key={q} className="rl-q"><summary>{q}<ChevronRight aria-hidden /></summary><p>{a.replace(/`/g, "")}</p></details>
              ))}
            </div>
          </section>
        )}

        {tab === "all" && (
          <section className="rl-sec" style={{ marginTop: 18 }} aria-label="Shortcuts">
            <div className="rl-short">
              {SHORTCUTS.map((s, i) => (
                <Link key={s.to} to={s.to}><i style={{ "--c": wash(tone(i * 3)) } as React.CSSProperties}><s.icon aria-hidden /></i><span>{s.label}</span></Link>
              ))}
            </div>
          </section>
        )}

        {show("features") && (
          <section className="rl-sec" aria-labelledby="rl-start">
            <div className="rl-sec-head"><div><h2 id="rl-start">Start here</h2><p>New to rival? This is the quick way in.</p></div></div>
            <div className="rl-feature">
              <span className="rl-feature-art" style={{ "--c": wash("#0f766e") } as React.CSSProperties}><Play aria-hidden fill="currentColor" /></span>
              <div className="rl-feature-body">
                <h3>Set up in about a minute</h3>
                <p>Add rival to your server, then open the dashboard and switch on what you want. No commands to learn first.</p>
                <div className="rl-feature-foot">
                  <a href={INVITE_URL} className="rl-round rl-round-line" aria-label="Add rival to Discord"><Plus aria-hidden /></a>
                  <Link to="/docs/$slug" params={{ slug: "getting-started" }} className="rl-round rl-round-white" style={{ width: 40, height: 40 }} aria-label="Read the getting started guide"><Play aria-hidden fill="currentColor" /></Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {show("updates") && (
          <section className="rl-sec" aria-labelledby="rl-new">
            <div className="rl-sec-head"><h2 id="rl-new">What&apos;s new</h2><Link to="/changelog">Show all</Link></div>
            <div className="rl-row">
              {UPDATES.slice(0, tab === "updates" ? 20 : 10).map((u) => (
                <Link key={u.number} to="/changelog/$number" params={{ number: String(u.number) }} className="rl-card">
                  <UpdateArt u={u} size="md" />
                  <h3>{u.title}</h3>
                  <p>Update · {shortDate(u.date)}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {show("features") && (
          <section className="rl-sec" aria-labelledby="rl-browse">
            <div className="rl-sec-head"><h2 id="rl-browse">Browse all</h2><Link to="/commands">Every command</Link></div>
            <div className="rl-tiles">
              {FEATURES.map((f, i) => (
                <Link key={f.slug} to="/docs/$slug" params={{ slug: f.slug }} className="rl-tile" style={{ "--c": tone(i) } as React.CSSProperties}>
                  <b>{f.name}</b><small>{f.line}</small><i aria-hidden><f.icon /></i>
                </Link>
              ))}
            </div>
          </section>
        )}

        {show("features") && (
          <section className="rl-sec" aria-labelledby="rl-demo">
            <div className="rl-sec-head"><div><h2 id="rl-demo">See it in Discord</h2><p>Pick one and watch it set up, the way it looks in your server.</p></div></div>
            <div className="rl-demo"><HeroDemo /></div>
          </section>
        )}

        <section className="rl-close">
          <h2>Add rival to your server</h2>
          <p>Free to add. Everything is switched on from the dashboard or from Discord.</p>
          <div>
            <a href={INVITE_URL} className="rl-btn rl-btn-accent"><DiscordIcon aria-hidden className="size-5" /> Add to Discord</a>
            <Link to="/commands" className="rl-btn rl-btn-ghost">Browse commands</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
