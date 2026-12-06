import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import {
  Activity, Award, BadgeCheck, Braces, Check, DoorOpen, ExternalLink, Filter, FolderOpen, Gavel, Gift, Hand, Hash, Headphones, MessageSquare,
  MessageSquareText, Rss, ScrollText, Search, ShieldHalf, Sparkles, Ticket, TrendingUp, Trophy, UserPlus, UserX, Users, type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Empty, Panel, SectionLabel, Seg } from "@/components/g";
import { botApi } from "@/lib/bot-api";
import { guildQuery, sessionQuery } from "@/lib/queries";
import { defaultAvatar, guildBanner, guildIcon } from "@/lib/site";
import { Loading, PageHead, Problem, useBotGuild } from "./kit";

import { BoostGem } from "./server-extras";
type Range = "7d" | "30d" | "90d";
type Point = { label: string; messages?: number; joins?: number; leaves?: number; interactions?: number; voice?: number };
type Live = { points?: Point[]; activity?: { id: string; message: string; kind?: string; createdAt: string }[] };

const RANGES: { id: Range; label: string }[] = [{ id: "7d", label: "7d" }, { id: "30d", label: "30d" }, { id: "90d", label: "90d" }];
const DAYS: Record<Range, number> = { "7d": 7, "30d": 30, "90d": 90 };
const sum = (points: Point[], k: keyof Point) => points.reduce((n, p) => n + (Number(p[k]) || 0), 0);

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

function useLive(id: string, range: Range) {
  return useQuery({ queryKey: ["guild-live-stats", id, range], queryFn: () => botApi<Live>(`guilds/${id}/stats?range=${range}`), retry: false, refetchInterval: (q) => (q.state.data ? 30_000 : false) });
}

/** One number in a glass tile: an icon tile and label on top, the figure under it. */
function Stat({ label, value, note, icon: Icon }: { label: string; value: ReactNode; note?: ReactNode; icon?: LucideIcon | ((props: { className?: string }) => ReactNode) }) {
  return (
    <div className="g-stat">
      <div className="g-stat-top">{Icon && <span className="g-stat-ico" aria-hidden><Icon /></span>}<div className="g-stat-label">{label}</div></div>
      <div className="g-stat-value">{value}</div>
      {note && <div className="mt-1 text-[13px] font-light text-[#67676b]">{note}</div>}
    </div>
  );
}

function Chart({ points, k, k2 }: { points: Point[]; k: keyof Point; k2?: keyof Point | undefined }) {
  return (
    <div className="h-64 px-1 pt-4 pb-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 14, left: -18, bottom: 0 }}>
          <defs><linearGradient id={`g-${String(k)}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ececee" stopOpacity={0.22} /><stop offset="100%" stopColor="#ececee" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "#67676b", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={18} />
          <YAxis tick={{ fill: "#67676b", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip cursor={{ stroke: "rgba(255,255,255,0.15)" }} contentStyle={{ background: "#0e0e11", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12, fontSize: 13 }} labelStyle={{ color: "#ececee" }} itemStyle={{ color: "#c9c9cf" }} />
          <Area type="monotone" dataKey={k} stroke="#ececee" strokeWidth={1.8} fill={`url(#g-${String(k)})`} dot={false} activeDot={{ r: 3.5 }} animationDuration={600} />
          {k2 && <Area type="monotone" dataKey={k2} stroke="#8d8d93" strokeWidth={1.4} strokeDasharray="4 4" fill="transparent" dot={false} animationDuration={600} />}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const NO_DATA = <Empty icon={Activity} title="No activity data yet" text="rival starts recording statistics for this server as soon as it sees messages. Check back in a day or two." />;

/* ------------------------------------------------------------------------------------------------ overview */
/*
 * The overview (hesis, 20:03 on 2026-11-25, a screenshot of another dashboard's overview: "keep it like it is but just
 * slightly more like this… it feels like there's nothing on it"). Same cards and colours as before, more on them:
 * the date over the greeting, the server's own card (picture, counts, how much is set up), activity with the change
 * against the period before, next steps, a row of counts, and who and where is most active plus what happened lately.
 * Every number is the bot's; anything it can't answer is left out or shown as a dash, never guessed.
 */
type Change = { n: number; prev: number; pct: number };
type Ov = {
  days: number;
  totals: { messages: Change; voiceHours: Change; communicators: Change; reactions: Change; joins: number; leaves: number };
  series: { day: string; messages: number; voice: number; people: number }[];
  channels: { id: string; name: string; n: number; share: number }[];
  members: { id: string; name: string; avatar: string | null; n: number; share: number }[];
};
type Counts = Partial<Record<"cases" | "openTickets" | "ticketPanels" | "xpMembers" | "feeds" | "autoresponders" | "giveaways" | "logChannels", number | null>>;
type Status = { status: Record<string, boolean> };

const OV_RANGE: Record<Range, string> = { "7d": "week", "30d": "month", "90d": "quarter" };
type Kind = "messages" | "voice" | "people";
const KINDS: { id: Kind; label: string; icon: LucideIcon; unit: string }[] = [
  { id: "messages", label: "Messages", icon: MessageSquare, unit: "messages" },
  { id: "voice", label: "Voice", icon: Headphones, unit: "hours in voice" },
  { id: "people", label: "Members", icon: Users, unit: "members who talked" },
];

/** The eight things "set up" counts, each with the page that sets it up. `on` reads the bot's status and counts. */
const SETUP: { id: string; label: string; tab: string; icon: LucideIcon; title: string; text: string; on: (s: Record<string, boolean>, c: Counts) => boolean | null }[] = [
  { id: "antinuke", label: "Antinuke", tab: "antinuke", icon: ShieldHalf, title: "Turn on antinuke", text: "Stops anyone deleting channels, roles or members in bulk.", on: (s) => s["antinuke"] ?? null },
  { id: "automod", label: "Automod", tab: "automod", icon: Filter, title: "Turn on auto moderation", text: "Catches spam, invites, links and blocked words.", on: (s) => s["automod"] ?? null },
  { id: "logs", label: "Logs", tab: "logging", icon: ScrollText, title: "Pick log channels", text: "Every case, edit and deletion posted where you choose.", on: (_, c) => (c.logChannels == null ? null : c.logChannels > 0) },
  { id: "verification", label: "Join gate", tab: "verification", icon: DoorOpen, title: "Turn on the join gate", text: "New members press a button before they can talk.", on: (s) => s["verification"] ?? null },
  { id: "welcome", label: "Welcome", tab: "greetings", icon: Hand, title: "Welcome new members", text: "A message for everyone who joins.", on: (s) => s["welcome"] ?? null },
  { id: "leveling", label: "Leveling", tab: "leveling", icon: Award, title: "Turn on leveling", text: "XP for chatting, level-up messages and reward roles.", on: (s) => s["leveling"] ?? null },
  { id: "voicemaster", label: "VoiceMaster", tab: "voicemaster", icon: Headphones, title: "Set up VoiceMaster", text: "Join-to-create voice channels people run themselves.", on: (s) => s["voicemaster"] ?? null },
  { id: "tickets", label: "Tickets", tab: "tickets", icon: Ticket, title: "Post a ticket panel", text: "Private support channels with one button.", on: (_, c) => (c.ticketPanels == null ? null : c.ticketPanels > 0) },
];

const TILES: { key: keyof Counts; label: string; icon: LucideIcon; tab: string }[] = [
  { key: "cases", label: "Mod cases", icon: FolderOpen, tab: "cases" },
  { key: "openTickets", label: "Open tickets", icon: Ticket, tab: "tickets" },
  { key: "xpMembers", label: "Members with XP", icon: Award, tab: "leveling" },
  { key: "feeds", label: "Social feeds", icon: Rss, tab: "feeds" },
  { key: "autoresponders", label: "Autoresponders", icon: MessageSquareText, tab: "autoresponders" },
  { key: "giveaways", label: "Giveaways running", icon: Gift, tab: "giveaways" },
];

const fmt = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString());
const when = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
const shortDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function OvLink({ guild, tab, className, children }: { guild: string; tab: string; className?: string; children: ReactNode }) {
  return <Link to="/dashboard/$guildId/$tab" params={{ guildId: guild, tab }} className={className}>{children}</Link>;
}

function Bars({ data, k }: { data: Ov["series"]; k: Kind }) {
  const points = data.map((p) => ({ label: shortDay(p.day), value: p[k] }));
  return (
    <div className="ov-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 8, right: 4, left: -6, bottom: 0 }} barCategoryGap="22%">
          <defs><linearGradient id="ov-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d9d8de" stopOpacity={0.95} /><stop offset="100%" stopColor="#6d6c74" stopOpacity={0.75} /></linearGradient></defs>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "#67676b", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={22} />
          <YAxis tick={{ fill: "#67676b", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} width={44} />
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} contentStyle={{ background: "#0e0e11", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12, fontSize: 13 }} labelStyle={{ color: "#ececee" }} itemStyle={{ color: "#c9c9cf" }} formatter={(v) => [Number(v).toLocaleString(), KINDS.find((x) => x.id === k)!.label]} />
          <Bar dataKey="value" fill="url(#ov-bar)" radius={[6, 6, 2, 2]} maxBarSize={44} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** A list: its heading with a link to the whole page beside it, then a card of rows (or a quiet empty line). */
function ListCard({ title, guild, tab, action, icon, empty, children }: { title: string; guild: string; tab: string; action: string; icon: LucideIcon; empty: string; children?: ReactNode[] }) {
  const Icon = icon;
  return (
    <section className="rl-sec ov-list">
      <div className="rl-sec-head"><div><h2>{title}</h2></div><OvLink guild={guild} tab={tab}>{action}</OvLink></div>
      <div className="rd-card">
        {children && children.length ? <div className="ov-rows">{children}</div> : <div className="ov-none"><span className="g-stat-ico" aria-hidden><Icon /></span><p>{empty}</p></div>}
      </div>
    </section>
  );
}

type Part = "numbers" | "activity" | "setup" | "people";
const PARTS: { id: "all" | Part; label: string }[] = [{ id: "all", label: "All" }, { id: "numbers", label: "Numbers" }, { id: "activity", label: "Activity" }, { id: "setup", label: "Set up" }, { id: "people", label: "People" }];

const openSearch = () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));

export function DashboardOverview({ id }: { id: string }) {
  const { data: session } = useSuspenseQuery(sessionQuery);
  const [range, setRange] = useState<Range>("7d");
  const [kind, setKind] = useState<Kind>("messages");
  const [view, setView] = useState<"all" | Part>("all");
  const guild = useQuery(guildQuery(id));
  const bot = useBotGuild(id);
  const live = useLive(id, range);
  const ov = useQuery({ queryKey: ["guild-ov", id, range], queryFn: () => botApi<Ov>(`guilds/${id}/overview?range=${OV_RANGE[range]}`), retry: false, refetchInterval: (q) => (q.state.data ? 60_000 : false) });
  const counts = useQuery({ queryKey: ["guild-counts", id], queryFn: () => botApi<Counts>(`guilds/${id}/counts`), retry: false, staleTime: 30_000 });
  const status = useQuery({ queryKey: ["guild-status", id], queryFn: () => botApi<Status>(`guilds/${id}/status`), retry: false, staleTime: 30_000 });

  const name = bot.data?.name ?? guild.data?.name ?? "your server";
  const user = session?.user;
  const avatar = user ? (user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=96` : defaultAvatar(user.id)) : null;
  const icon = bot.data?.icon ?? (guild.data ? guildIcon(id, guild.data.icon, 128) : null);
  // A banner that won't load (removed since Discord told us about it) is left out, and the header keeps its plain wash.
  const [bannerBroken, setBannerBroken] = useState(false);
  const banner = guild.data?.banner && !bannerBroken ? guildBanner(id, guild.data.banner, 1024) : null;
  const text = bot.data?.channels.filter((c) => c.type === "text").length;
  const voice = bot.data?.channels.filter((c) => c.type === "voice").length;
  const members = bot.data?.members ?? guild.data?.members;

  const c = counts.data ?? {};
  const s = status.data?.status;
  const setup = s ? SETUP.map((item) => ({ ...item, done: item.on(s, c) })) : [];
  const known = setup.filter((x) => x.done !== null);
  const done = known.filter((x) => x.done).length;
  const todo = known.filter((x) => !x.done);

  const o = ov.data;
  const total = o ? (kind === "messages" ? o.totals.messages : kind === "voice" ? o.totals.voiceHours : o.totals.communicators) : null;
  const hasData = Boolean(o?.series.some((p) => p.messages + p.voice + p.people > 0));
  const activity = live.data?.activity ?? [];
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  // Which sections show, picked with the pill tabs under the header (the homepage does the same with its own).
  const show = (part: Part) => view === "all" || view === part;
  const mine = session?.guilds.find((g) => g.id === id);
  const role = mine ? (mine.owner ? "Owner" : mine.staff ? "Staff" : "Manager") : null;

  return (
    <div className="ov rd-ov">
      {/* The top of the page is the server, the way the homepage's top is rival: its picture, its name very large,
          its counts in a line, then what you can do. */}
      <header className="rd-hero g-rise" data-banner={banner ? "" : undefined}>
        {banner && <img src={banner} alt="" className="rd-hero-bg" draggable={false} onError={() => setBannerBroken(true)} />}
        <div className="rd-hero-in">
          {icon ? <img src={icon} alt="" className="rd-hero-art" /> : <span className="rd-hero-art" aria-hidden>{name.slice(0, 2)}</span>}
          <div className="min-w-0">
            <p className="rd-hero-kicker"><BadgeCheck aria-hidden /> {role ? `${role} · ` : ""}{today}</p>
            <h1 className="rd-hero-name">{name}</h1>
            <p className="rd-hero-counts">
              {members != null && <span><b>{members.toLocaleString()}</b> members</span>}
              {guild.data?.online ? <span><b>{guild.data.online.toLocaleString()}</b> online</span> : null}
              {guild.data && <span><b>{(guild.data.boosts ?? 0).toLocaleString()}</b> boosts</span>}
              {text != null && <span><b>{text}</b> text</span>}
              {voice != null && <span><b>{voice}</b> voice</span>}
            </p>
          </div>
        </div>
      </header>
      <div className="rd-hero-row g-rise">
        <p className="rd-hero-line">{avatar && <img src={avatar} alt="" />}<span>{greeting()}, {user?.global_name ?? user?.username}. Here's what's happening in <b>{name}</b>.</span></p>
        <div className="rd-hero-actions">
          <a href={`https://discord.com/channels/${id}`} target="_blank" rel="noreferrer" className="rl-btn rl-btn-accent rl-btn-md"><ExternalLink /> Open in Discord</a>
          <button type="button" className="rl-btn rl-btn-ghost rl-btn-md" onClick={openSearch}><Search /> Jump to</button>
          <OvLink guild={id} tab="embeds" className="rl-btn rl-btn-ghost rl-btn-md"><Braces /> Embed builder</OvLink>
        </div>
      </div>

      <div className="rl-chips rd-chips" role="tablist" aria-label="What to show">
        {PARTS.map((part) => <button key={part.id} type="button" role="tab" aria-selected={view === part.id} className="rl-chip" data-on={view === part.id || undefined} onClick={() => setView(part.id)}>{part.label}</button>)}
      </div>

      {show("numbers") && (
        <section className="rl-sec">
          <div className="rl-sec-head"><div><h2>{name} right now</h2><p>Counted by rival in this server.</p></div></div>
          <div className="rl-stats rd-stats">
            {TILES.map((t) => (
              <OvLink key={t.key} guild={id} tab={t.tab} className="rl-stat">
                <span>{t.label}<t.icon aria-hidden /></span>
                <b>{counts.isPending ? "…" : fmt(c[t.key])}</b>
              </OvLink>
            ))}
          </div>
        </section>
      )}

      {show("activity") && (
        <section className="rl-sec">
          <div className="rl-sec-head"><div><h2>Activity</h2><p>{KINDS.find((x) => x.id === kind)!.unit} in the last {DAYS[range]} days</p></div><OvLink guild={id} tab="analytics">Analytics</OvLink></div>
          <div className="rd-card ov-activity">
            <div className="rd-act-top">
              {total ? (
                <div className="ov-big">
                  <b>{total.n.toLocaleString()}</b>
                  {(total.n > 0 || total.prev > 0) && <span className="ov-change" data-down={total.pct < 0 || undefined}>{total.pct < 0 ? "▼" : "▲"} {Math.abs(Math.round(total.pct))}% <em>vs the {o!.days} days before</em></span>}
                </div>
              ) : <div className="ov-big"><b>—</b></div>}
              <Seg className="shrink-0" label="Time range" value={range} onChange={setRange} items={RANGES} />
            </div>
            <Seg className="ov-kinds" label="What to show" value={kind} onChange={setKind} items={KINDS.map(({ id: kid, label, icon: kIcon }) => ({ id: kid, label, icon: kIcon }))} />
            {ov.isPending ? <Loading label="Loading your server's numbers…" /> : ov.error ? <Problem error={ov.error} onRetry={() => void ov.refetch()} /> : hasData ? <Bars data={o!.series} k={kind} /> : NO_DATA}
          </div>
        </section>
      )}

      {show("setup") && (
        <section className="rl-sec">
          <div className="rl-sec-head"><div><h2>Set up</h2><p>{known.length > 0 ? `${done} of ${known.length} switched on in this server.` : "What is switched on in this server."}</p></div></div>
          {status.isPending ? <div className="rd-card"><Loading /></div> : !known.length ? (
            <div className="rd-card ov-none"><span className="g-stat-ico" aria-hidden><Sparkles /></span><p>Setup progress shows here once rival's settings link answers.</p></div>
          ) : (
            <>
              <div className="rd-progress" role="img" aria-label={`${done} of ${known.length} set up`}><i style={{ width: `${(done / known.length) * 100}%` }} /></div>
              <div className="rl-short rd-short">
                {known.map((x) => (
                  <OvLink key={x.id} guild={id} tab={x.tab}>
                    <i data-on={x.done || undefined} aria-hidden><x.icon /></i>
                    <span>{x.label}</span>
                    {x.done ? <Check className="rd-short-on" aria-label="On" /> : <em>Off</em>}
                  </OvLink>
                ))}
              </div>
              {todo.length > 0 ? (
                <div className="rd-card rd-rows rd-steps">
                  {todo.slice(0, 4).map((x) => (
                    <OvLink key={x.id} guild={id} tab={x.tab} className="rd-rowlink">
                      <span className="rd-row-ico" aria-hidden><x.icon /></span>
                      <span className="min-w-0 flex-1"><b>{x.title}</b><small>{x.text}</small></span>
                      <span className="rd-do">Set up</span>
                    </OvLink>
                  ))}
                </div>
              ) : <p className="rd-allset"><Sparkles aria-hidden /> Everything here is set up. Nice.</p>}
            </>
          )}
        </section>
      )}

      {show("people") && (
        <div className="rd-three">
          <ListCard title="Most active" guild={id} tab="leaderboards" action="Leaderboard" icon={Trophy} empty={`No one has talked in the last ${DAYS[range]} days yet.`}>
            {(o?.members ?? []).slice(0, 5).map((m, i) => (
              <div key={m.id} className="ov-row">
                <span className="ov-rank">{i + 1}</span>
                {m.avatar ? <img src={m.avatar} alt="" className="ov-av" /> : <span className="ov-av" />}
                <span className="min-w-0 flex-1"><b>{m.name}</b><span className="ov-share"><i style={{ width: `${Math.max(4, m.share)}%` }} /></span></span>
                <span className="ov-n">{m.n.toLocaleString()}</span>
              </div>
            ))}
          </ListCard>
          <ListCard title="Top channels" guild={id} tab="analytics" action="Analytics" icon={Hash} empty={`No messages in the last ${DAYS[range]} days yet.`}>
            {(o?.channels ?? []).slice(0, 5).map((ch) => (
              <div key={ch.id} className="ov-row">
                <span className="ov-hash"><Hash /></span>
                <span className="min-w-0 flex-1"><b>{ch.name}</b><span className="ov-share"><i style={{ width: `${Math.max(4, ch.share)}%` }} /></span></span>
                <span className="ov-n">{Math.round(ch.share)}%</span>
              </div>
            ))}
          </ListCard>
          <ListCard title="Recently" guild={id} tab="cases" action="All cases" icon={Activity} empty="Joins, leaves and mod cases show up here as they happen.">
            {activity.slice(0, 5).map((a) => (
              <div key={a.id} className="ov-row">
                <span className="ov-kind" data-kind={a.kind}>{a.kind === "join" ? <UserPlus /> : a.kind === "leave" ? <UserX /> : <Gavel />}</span>
                <span className="min-w-0 flex-1 truncate">{a.message}</span>
                <span className="ov-when">{when(a.createdAt)}</span>
              </div>
            ))}
          </ListCard>
        </div>
      )}
    </div>
  );
}

type Metric = "messages" | "voice" | "members";

export function AnalyticsPage({ id }: { id: string }) {
  const [range, setRange] = useState<Range>("30d");
  const [metric, setMetric] = useState<Metric>("messages");
  const live = useLive(id, range);
  const points = live.data?.points ?? [];
  const k: keyof Point = metric === "voice" ? "voice" : metric === "members" ? "joins" : "messages";
  const hasData = points.some((p) => Number(p[k]) > 0 || (metric === "members" && Number(p.leaves) > 0));
  return (
    <div>
      <PageHead title="Analytics" desc="What happens in your server, recorded day by day." aside={<Seg label="Time range" value={range} onChange={setRange} items={RANGES} />} />
      <Seg className="mb-5" label="What to show" value={metric} onChange={setMetric} items={[{ id: "messages", label: "Messages" }, { id: "voice", label: "Voice" }, { id: "members", label: "Members" }]} />
      {live.isPending ? <Loading /> : live.error ? <Problem error={live.error} onRetry={() => void live.refetch()} /> : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {metric === "members" ? (
              <><Stat icon={UserPlus} label="Joined" value={sum(points, "joins").toLocaleString()} /><Stat icon={UserX} label="Left" value={sum(points, "leaves").toLocaleString()} /><Stat icon={TrendingUp} label="Net" value={(sum(points, "joins") - sum(points, "leaves")).toLocaleString()} /></>
            ) : (
              <><Stat icon={metric === "voice" ? Headphones : MessageSquare} label={metric === "voice" ? "Hours in voice" : "Messages"} value={sum(points, k).toLocaleString()} /><Stat icon={Activity} label="Per day" value={Math.round(sum(points, k) / Math.max(1, points.length)).toLocaleString()} /><Stat icon={Trophy} label="Best day" value={Math.max(0, ...points.map((p) => Number(p[k]) || 0)).toLocaleString()} /></>
            )}
          </div>
          <Panel>{hasData ? <Chart points={points} k={k} k2={metric === "members" ? "leaves" : undefined} /> : NO_DATA}</Panel>
        </div>
      )}
    </div>
  );
}

type Growth = { total: number; humans: number | null; bots: number | null; boosts: number; tier: number; series: { day: string; joins: number; leaves: number }[]; inviters: { id: string; name: string; avatar: string | null; n: number }[] };

export function MembersPage({ id }: { id: string }) {
  const [range, setRange] = useState<"week" | "month" | "quarter">("month");
  const request = useQuery({ queryKey: ["growth", id, range], queryFn: () => botApi<Growth>(`guilds/${id}/members?range=${range}`), retry: false });
  const g = request.data;
  const points = (g?.series ?? []).map((p) => ({ label: p.day.slice(5).replace("-", "/"), joins: p.joins, leaves: p.leaves }));
  const joins = points.reduce((n, p) => n + p.joins, 0);
  const leaves = points.reduce((n, p) => n + p.leaves, 0);
  return (
    <div>
      <PageHead title="Members" desc="Who joined, who left, and who brought them in." aside={<Seg label="Time range" value={range} onChange={setRange} items={[{ id: "week", label: "7d" }, { id: "month", label: "30d" }, { id: "quarter", label: "90d" }]} />} />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat icon={Users} label="Members" value={g!.total.toLocaleString()} note={g!.humans != null && g!.bots != null ? `${g!.humans.toLocaleString()} people · ${g!.bots.toLocaleString()} bots` : undefined} />
            <Stat icon={UserPlus} label="Joined" value={joins.toLocaleString()} />
            <Stat icon={UserX} label="Left" value={leaves.toLocaleString()} />
            <Stat icon={BoostGem} label="Boosts" value={g!.boosts.toLocaleString()} note={`Level ${g!.tier}`} />
          </div>
          <Panel>
            <div className="flex items-center justify-between px-5 pt-5"><span className="text-[15px] font-medium">Joins and leaves</span><span className="text-[13px] font-light text-[#67676b]">solid joins · dashed leaves</span></div>
            {joins + leaves > 0 ? <Chart points={points} k="joins" k2="leaves" /> : NO_DATA}
          </Panel>
          <SectionLabel>Top inviters</SectionLabel>
          <Panel>
            {g!.inviters.length ? g!.inviters.map((m, i) => (
              <div key={m.id} className="g-list-item">
                <span className="w-6 text-center font-display text-[15px] font-bold text-[#8d8d93]">{i + 1}</span>
                {m.avatar ? <img src={m.avatar} alt="" className="g-avatar" /> : <span className="g-avatar" />}
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{m.name}</span>
                <span className="text-[15px] tabular-nums">{m.n.toLocaleString()}<span className="ml-1 text-[13px] font-light text-[#8d8d93]">invites</span></span>
              </div>
            )) : <Empty icon={Users} title="No invites tracked yet" text="Once invite tracking is on, the people who bring members in show up here." />}
          </Panel>
        </div>
      )}
    </div>
  );
}

