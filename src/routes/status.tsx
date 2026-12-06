import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, Boxes, CheckCircle2, Clock, Database, Globe, LayoutDashboard, Music2, Radio, RefreshCw, Server, Siren, Terminal, Timer, Users, Wifi, Zap, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { statsQuery } from "@/lib/queries";
import { healthQuery } from "@/lib/health";
import { fmt } from "@/lib/site";
import { getStats } from "@/lib/discord.functions";
import { StatusTabs } from "@/components/status-tabs";
import { Reveal } from "@/components/reveal";
import { cn } from "@/lib/utils";
import type { Health } from "@/lib/health";

// The status page (sx-* styles, the last block of styles.css). Its shape since 01:31 on 2026-11-26, after hesis sent
// evict.bot's status page ("take inspiration", "roomier"): one card that says how rival is with a bar for each of
// its last health checks, four big tiles, a list of live figures, charts of the gateway ping and the database's
// answer time, a card per shard, then every service. Every state and number here is measured: what only the bot can
// report is "Checking" or "No answer" until /api/public/health answers, never "Operational" on a guess, and the bars
// and charts are the bot's own checks (one every five minutes, kept since it last started).
// Since 02:26 on 2026-11-28 (hesis sent greed's status page) the shards come straight after the headline card, each a
// card after greed's: its name, "updated …" and its state as a pill on top, then uptime, latency, servers and users
// with small labels and icons. Still only what the bot reports.

export const Route = createFileRoute("/status")({
  head: () => ({
    meta: [
      { title: "System status — rival" },
      { name: "description", content: "Live health of rival: shards, latency and every service, checked every 20 seconds." },
      { property: "og:title", content: "System status — rival" },
      { property: "og:description", content: "Live health of every rival service." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(statsQuery),
  component: Status,
});

type Svc = { name: string; icon: LucideIcon; ok: boolean | null; ms: number | null; scope: string; sub?: string; warn?: string };

const latencyTone = (ms: number | null) => (ms === null || ms < 0 ? "off" : ms < 250 ? "ok" : ms < 800 ? "warn" : "bad");
const memory = (mb: number) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`);
function uptime(s: number) {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d} day${d === 1 ? "" : "s"}` : h ? `${h}h ${m}m` : `${m}m`;
}

function Status() {
  const initial = useSuspenseQuery(statsQuery).data;
  const { data: stats = initial } = useQuery({ ...statsQuery, queryFn: () => getStats(), refetchInterval: 60_000 });
  const { data: health, isFetched } = useQuery(healthQuery);
  const svc = health?.services;
  const asked = isFetched;
  const unknownScope = asked ? "No answer from rival" : "Checking";
  const fromBot = (ok: boolean | undefined, ms: number | undefined, good = "All systems normal"): Pick<Svc, "ok" | "ms" | "scope"> =>
    svc ? { ok: Boolean(ok), ms: ms ?? null, scope: ok ? good : "Not answering" } : { ok: null, ms: null, scope: unknownScope };
  const services: Svc[] = [
    { name: "Gateway", icon: Radio, ...fromBot(svc?.gateway.ok, svc?.gateway.ms) },
    { name: "Commands", icon: Terminal, ...fromBot(svc?.commands.ok, undefined, svc?.commands.count ? `${fmt(svc.commands.count)} commands loaded` : "All systems normal") },
    { name: "Database", icon: Database, ...fromBot(svc?.database.ok, svc?.database.ms) },
    { name: "Cache", icon: Boxes, ...(svc ? { ok: true, ms: svc.cache.ok ? svc.cache.ms : null, scope: svc.cache.ok ? "All systems normal" : "Running on the in-memory fallback", ...(svc.cache.ok ? {} : { warn: "Fallback" }) } : { ok: null, ms: null, scope: unknownScope }) },
    { name: "Music", icon: Music2, ...fromBot(svc?.music.ok, undefined, svc?.music.players ? `Playing in ${svc.music.players} server${svc.music.players === 1 ? "" : "s"}` : "All systems normal") },
    { name: "Dashboard API", icon: LayoutDashboard, ok: health ? true : asked ? false : null, ms: null, scope: health ? "All systems normal" : asked ? "Unreachable" : "Checking" },
    { name: "Discord API", icon: Globe, ok: stats.servers !== null, ms: null, scope: stats.servers !== null ? "All systems normal" : "Not answering" },
    { name: "Website", icon: Zap, ok: true, ms: null, scope: "All systems normal" },
  ];
  const up = services.filter((s) => s.ok === true).length;
  const bad = services.filter((s) => s.ok === false);
  const state = bad.length ? "bad" : health ? "ok" : "wait";

  const servers = health?.servers ?? stats.servers;
  const users = health?.users ?? stats.users;
  const shards = health?.shards?.length
    ? health.shards
    : stats.shards.map((s) => ({ id: s.id, ping: -1, guilds: s.servers, status: undefined as number | undefined, users: undefined as number | undefined }));

  const checks = (health?.history ?? []).slice(-BARS);
  const okCheck = (c: Health["history"][number]) => c[1] >= 0 && c[1] < 1500 && c[2] >= 0;
  const failed = checks.filter((c) => !okCheck(c)).length;
  const ws = health && health.ws >= 0 ? Math.round(health.ws) : null;
  const headline = state === "bad" ? `${bad.length} ${bad.length > 1 ? "parts" : "part"} not answering` : state === "ok" ? "rival is running smoothly" : "Checking rival";
  const line = state === "bad"
    ? `${bad.map((b) => b.name).join(", ")} ${bad.length > 1 ? "aren't" : "isn't"} answering right now. The rest of rival is.`
    : state === "ok" ? "The gateway, database, cache and commands are all answering." : asked ? "rival didn't answer this time. Asking again every 20 seconds." : "Asking rival how it's doing.";

  return (
    <main className="g-wrap sx pb-24">
      <StatusTabs title="System status" />

      <section className="sx-hero" data-state={state} aria-live="polite">
        <h2><i className="sx-dot" data-state={state} aria-hidden />{headline}</h2>
        <p>{line}</p>
        <small><i aria-hidden /><Ago at={health?.at ?? stats.checkedAt} /></small>
        <div className="sx-bars" role="img" aria-label={checks.length ? `${checks.length - failed} of the last ${checks.length} health checks passed` : "No health checks yet"}>
          {Array.from({ length: BARS }, (_, i) => {
            const c = checks[i - (BARS - checks.length)];
            return <i key={i} data-tone={c ? (okCheck(c) ? "ok" : "bad") : "none"} />;
          })}
        </div>
        <p className="sx-hero-foot">
          {checks.length ? <>The last {checks.length} {checks.length === 1 ? "check" : "checks"}, one every 5 minutes{failed ? <>, {failed} missed</> : null}</> : "Checks start a minute after rival does"}
          <br />{ws !== null ? <>The gateway is answering in <b>{ws}ms</b></> : asked ? "The gateway didn't answer" : "Waiting for the gateway"}
        </p>
      </section>

      {shards.length > 0 && (
        <div className="gs-shards" aria-label={shards.length === 1 ? "Shard" : "Shards"}>
          {shards.map((sh) => {
            const ok = sh.status !== undefined ? sh.status === 0 : health ? true : asked ? false : null;
            return (
              <article key={sh.id} className="gs-shard">
                <header>
                  <div>
                    <h3>Shard {sh.id}</h3>
                    <small><RefreshCw aria-hidden /><Ago at={health?.at ?? stats.checkedAt} updated /></small>
                  </div>
                  <span className="gs-pill" data-state={ok === null ? "wait" : ok ? "ok" : "bad"}><i aria-hidden />{ok === null ? "Checking" : ok ? "Operational" : "Not answering"}</span>
                </header>
                <dl>
                  <div><dt>Uptime</dt><dd><ArrowUpRight aria-hidden />{health ? uptime(health.uptime) : "—"}</dd></div>
                  <div><dt>Latency</dt><dd><Wifi aria-hidden />{sh.ping > 0 ? `${sh.ping}ms` : "—"}</dd></div>
                  <div><dt>Servers</dt><dd><Server aria-hidden />{fmt(sh.guilds)}</dd></div>
                  <div><dt>Users</dt><dd><Users aria-hidden />{sh.users !== undefined ? fmt(sh.users) : "—"}</dd></div>
                </dl>
              </article>
            );
          })}
        </div>
      )}

      <div className="sx-tiles">
        <Tile icon={Server} label="Servers" value={servers !== null ? fmt(servers) : "—"} />
        <Tile icon={Users} label="Members" value={users !== null ? fmt(users) : "—"} />
        <Tile icon={Zap} label="Ping" value={ws !== null ? `${ws}ms` : "—"} tone={ws !== null ? latencyTone(ws) : undefined} />
        <Tile icon={Timer} label="Uptime" value={health ? uptime(health.uptime) : "—"} />
      </div>

      {svc && (
        <div className="sx-list">
          {svc.commands.count ? <Fig value={fmt(svc.commands.count)} label="Commands loaded and ready" /> : null}
          <Fig value={String(svc.music.players ?? 0)} label={svc.music.players === 1 ? "Server playing music now" : "Servers playing music now"} />
          <Fig value={svc.database.ok ? `${Math.round(svc.database.ms)}ms` : "—"} label={svc.database.ok ? "For the database to answer" : "The database isn't answering"} />
          <Fig value={svc.cache.ok ? `${Math.round(svc.cache.ms)}ms` : "Fallback"} label={svc.cache.ok ? "For the cache to answer" : "The cache is running in memory"} />
          {health && health.memory > 0 ? <Fig value={memory(health.memory)} label="Memory in use" /> : null}
        </div>
      )}

      <Reveal className="nx-fade">
        <Chart icon={Radio} title="Gateway ping" sub="How long Discord takes to answer rival" points={(health?.history ?? []).slice(-CHART)} pick={1} now={ws} colour="#7fcb9c" />
        <Chart icon={Database} title="Database" sub="How long a query takes to come back" points={(health?.history ?? []).slice(-CHART)} pick={2} now={svc?.database.ok ? Math.round(svc.database.ms) : null} colour="#98ccc0" />
      </Reveal>

      <Reveal className="nx-fade">
        <div className="sx-h-row">
          <h2 className="sx-h">Services <span>{up}/{services.length}</span></h2>
          <span className="sx-h-note">{state === "bad" ? "Some aren't answering" : state === "ok" ? "All operational" : "Checking"}</span>
        </div>
        <div className="sv-groups sx-groups">
          <Group name="rival" rows={services.slice(0, 5)} />
          <Group name="Website and APIs" rows={services.slice(5)} />
        </div>
      </Reveal>
    </main>
  );
}

const BARS = 40;
const CHART = 48;

/** A big live figure on its own row: the number, then what it is. */
function Fig({ value, label }: { value: string; label: string }) {
  return <div className="sx-fig"><b>{value}</b><span>{label}</span></div>;
}

/** The bot's recorded checks as a soft line, with the reading now large at the top right. Times are the browser's own. */
function Chart({ icon: Icon, title, sub, points, pick, now, colour }: { icon: LucideIcon; title: string; sub: string; points: Health["history"]; pick: 1 | 2; now: number | null; colour: string }) {
  const data = points.filter((p) => p[pick] >= 0).map((p) => ({ at: p[0], v: p[pick] }));
  const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const ticks = data.length >= 3 ? [data[0]!.at, data[Math.floor(data.length / 2)]!.at, data[data.length - 1]!.at] : data.map((d) => d.at);
  const id = `sx-g${pick}`;
  return (
    <div className="sx-chart">
      <div className="sx-chart-head">
        <div>
          <span className="sx-chart-title"><Icon aria-hidden />{title}</span>
          <span className="sx-chart-sub">{sub}</span>
        </div>
        <b style={{ color: now !== null ? colour : undefined }}>{now !== null ? `${now}ms` : "—"}</b>
      </div>
      {data.length >= 2 ? (
        <div className="sx-chart-plot">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={colour} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={colour} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="at" type="number" domain={["dataMin", "dataMax"]} hide />
              <YAxis hide domain={[0, (max: number) => Math.max(10, Math.ceil(max * 1.35))]} />
              <Tooltip cursor={{ stroke: "#2f3a3c", strokeWidth: 1 }} content={({ active, payload }) => active && payload?.[0] ? (
                <div className="sx-tip"><span>{time(Number(payload[0].payload.at))}</span><b>{title}: {Math.round(Number(payload[0].value))}ms</b></div>
              ) : null} />
              <Area type="monotone" dataKey="v" stroke={colour} strokeWidth={2} fill={`url(#${id})`} isAnimationActive={false} dot={false} activeDot={{ r: 4, fill: colour, stroke: "none" }} />
            </AreaChart>
          </ResponsiveContainer>
          <div className="sx-chart-times" aria-hidden>{ticks.map((t) => <span key={t}>{time(t)}</span>)}</div>
        </div>
      ) : (
        <p className="sx-chart-empty">The chart fills in as rival checks itself, once every 5 minutes.</p>
      )}
    </div>
  );
}

function Tile({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: ReactNode; tone?: string | undefined }) {
  return (
    <div className="sx-tile">
      <div className="sx-tile-label"><Icon aria-hidden /> {label}</div>
      <div className="sx-tile-value" data-tone={tone}>{value}</div>
    </div>
  );
}

/** One card of rows, after status.guns.lol's (hesis, 21:43 on 2026-11-24): the group's name and its state on
 * top, then a row per part with its icon, its name and how it is doing in a word and a dot. The word is measured
 * or it says so: Fast, Average or Slow from a real latency, Online when it answers but has no timing, Down when it
 * doesn't, Checking until the bot has been asked. */
function Group({ name, rows }: { name: string; rows: Svc[] }) {
  const bad = rows.filter((r) => r.ok === false).length;
  const waiting = rows.some((r) => r.ok === null);
  const tone = bad ? "bad" : waiting ? "wait" : "ok";
  return (
    <div className="sv-group">
      <div className="sv-head">
        <h3>{name}</h3>
        <p data-state={tone}>
          {tone === "bad" ? <Siren aria-hidden /> : tone === "ok" ? <CheckCircle2 aria-hidden /> : <Clock aria-hidden />}
          {tone === "bad" ? `${bad} not answering` : tone === "ok" ? "Operational" : "Checking"}
        </p>
      </div>
      {rows.map((r) => <Row key={r.name} row={r} />)}
    </div>
  );
}

function speed(r: Svc): { word: string; tone: "ok" | "warn" | "bad" | "off" } {
  if (r.ok === null) return { word: "Checking", tone: "off" };
  if (r.ok === false) return { word: "Down", tone: "bad" };
  if (r.warn) return { word: r.warn, tone: "warn" };
  if (r.ms === null) return { word: "Online", tone: "ok" };
  const t = latencyTone(r.ms);
  return { word: t === "ok" ? "Fast" : t === "warn" ? "Average" : "Slow", tone: t === "bad" ? "bad" : t === "warn" ? "warn" : "ok" };
}

function Row({ row }: { row: Svc }) {
  const { word, tone } = speed(row);
  const ms = row.ms !== null && row.ms >= 0 ? (row.ms === 0 ? "<1ms" : `${Math.round(row.ms)}ms`) : null;
  return (
    <div className="sv-row" title={row.scope || undefined}>
      <row.icon className="sv-ico" aria-hidden />
      <span className="sv-name">{row.name}{row.sub && <small>{row.sub}</small>}</span>
      <span className="sv-state">
        {ms && row.ok && <small>{ms}</small>}
        <span className={cn("sv-word", `ss-tone-${tone}`)}>{word}</span>
        <i className="sv-dot" data-tone={tone} aria-hidden />
      </span>
    </div>
  );
}

/** "Last checked 16s ago", counted on the page. Empty until the page has loaded, so the server and the browser never disagree about the time. */
function Ago({ at, updated }: { at: number; updated?: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (now === null) return <>&nbsp;</>;
  const s = Math.max(0, Math.round((now - at) / 1000));
  return <>{updated ? "updated" : "checked"} {s < 5 ? "just now" : s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`}</>;
}
