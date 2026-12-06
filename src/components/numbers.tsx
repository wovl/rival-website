// "rival in numbers" on the status page: every all-time count the bot keeps, one area at a time
// (commands, servers, tickets, giveaways, moderation…). The data comes from getNumbers(); each area
// carries its own counts, records, ranked list, split and daily series, so this draws whatever an
// area has and nothing here needs to change when the bot adds one. Styles: nb-* in styles.css.
import { Activity, Coins, Gift, Hash, Medal, Server, ShieldCheck, Star, Terminal, Ticket, Trophy, type LucideIcon, Wrench } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { NumArea, NumStat, Numbers } from "@/lib/numbers.functions";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  terminal: Terminal, server: Server, ticket: Ticket, gift: Gift, shield: ShieldCheck, activity: Activity, trophy: Trophy, coins: Coins, star: Star, wrench: Wrench,
};
const iconOf = (name: string) => ICONS[name] ?? Hash;

const full = (n: number) => Math.round(n).toLocaleString("en-US");
/** 1,204 stays as it is; 48,213,900 becomes 48.2M so a tile never wraps. */
export const short = (n: number) => {
  const v = Math.abs(n);
  if (v >= 1e9) return `${(n / 1e9).toFixed(v >= 1e10 ? 0 : 1)}B`;
  if (v >= 1e7) return `${(n / 1e6).toFixed(v >= 1e8 ? 0 : 1)}M`;
  return full(n);
};
const dayLabel = (day: string) => {
  const d = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? day : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
};

/** Counts up to `to` the first time it is on screen, and again whenever `to` changes. */
export function CountUp({ to, className }: { to: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setSeen(true), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  useEffect(() => {
    if (!seen) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(to);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 1400);
      setShown(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, seen]);
  return <span ref={ref} className={className} title={full(to)}>{short(seen ? shown : 0)}</span>;
}

function StatTile({ s }: { s: NumStat }) {
  return (
    <div className="nb-stat">
      <div className="nb-stat-label">{s.label}</div>
      <div className="nb-stat-value" title={full(s.value)}>{short(s.value)}{s.unit && <small>{s.unit}</small>}</div>
      {s.note && <div className="nb-stat-note">{s.note}</div>}
    </div>
  );
}

function Bars({ title, points }: { title: string; points: { day: string; value: number }[] }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const [at, setAt] = useState<number | null>(null);
  const shown = at === null ? null : points[at];
  return (
    <div className="nb-block" data-noswipe>
      <div className="nb-block-head"><span>{title}</span><span className="nb-block-note">{shown ? `${dayLabel(shown.day)} · ${full(shown.value)}` : `Peak ${full(max)}`}</span></div>
      <div className="nb-bars" onPointerLeave={() => setAt(null)}>
        {points.map((p, i) => (
          <button key={p.day} type="button" className="nb-bar" data-on={at === i || undefined} aria-label={`${dayLabel(p.day)}: ${full(p.value)}`}
            onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}>
            <i style={{ height: `${Math.max(3, (p.value / max) * 100)}%` }} />
          </button>
        ))}
      </div>
      <div className="nb-bars-ends"><span>{dayLabel(points[0]?.day ?? "")}</span><span>{dayLabel(points.at(-1)?.day ?? "")}</span></div>
    </div>
  );
}

function Ranked({ title, rows, code = false }: { title: string; rows: { name: string; value: number; tag?: string | null | undefined }[]; code?: boolean }) {
  const [all, setAll] = useState(false);
  const max = Math.max(1, ...rows.map((r) => r.value));
  const list = all ? rows : rows.slice(0, 8);
  return (
    <div className="nb-block">
      <div className="nb-block-head"><span>{title}</span><span className="nb-block-note">{rows.length} in all</span></div>
      <ol className="nb-rank">
        {list.map((r, i) => (
          <li key={r.name}>
            <span className="nb-rank-n">{i + 1}</span>
            <span className="nb-rank-main">
              <span className="nb-rank-name">{code ? <code>{r.name}</code> : r.name}{r.tag && <em>{r.tag}</em>}</span>
              <span className="nb-rank-bar"><i style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} /></span>
            </span>
            <span className="nb-rank-v" title={full(r.value)}>{short(r.value)}</span>
          </li>
        ))}
      </ol>
      {rows.length > 8 && <button type="button" className="nb-more" onClick={() => setAll((v) => !v)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
    </div>
  );
}

function AreaPanel({ area }: { area: NumArea }) {
  const Icon = iconOf(area.icon);
  return (
    <div className="nb-panel g-panel" key={area.id}>
      <div className="nb-head">
        <span className="nb-head-ico"><Icon strokeWidth={1.8} /></span>
        <div className="min-w-0">
          {area.headline
            ? <><CountUp to={area.headline.value} className="nb-big" /><div className="nb-big-label">{area.headline.label}</div></>
            : <div className="nb-big-label !mt-0 !text-[18px] !text-white">{area.label}</div>}
        </div>
      </div>
      {area.series && area.series.points.length > 1 && <Bars title={area.series.title} points={area.series.points} />}
      {area.stats.length > 0 && <div className="nb-stats">{area.stats.map((s) => <StatTile key={s.label} s={s} />)}</div>}
      {area.records.length > 0 && (
        <div className="nb-block">
          <div className="nb-block-head"><span>Records</span><span className="nb-block-note">The most there has ever been</span></div>
          <div className="nb-records">
            {area.records.map((r) => (
              <div key={r.label} className="nb-record">
                <span className="nb-record-ico"><Medal strokeWidth={1.8} /></span>
                <div className="min-w-0">
                  <div className="nb-record-value" title={full(r.value)}>{short(r.value)}{r.unit && <small>{r.unit}</small>}</div>
                  <div className="nb-record-label">{r.label}{r.note && <span> · {r.note}</span>}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {area.top && area.top.rows.length > 0 && <Ranked title={area.top.title} rows={area.top.rows} code={area.id === "commands"} />}
      {area.split && area.split.rows.length > 0 && <Ranked title={area.split.title} rows={area.split.rows} />}
    </div>
  );
}

/** The whole board: a row of areas to pick from, then the one that is picked. */
export function NumbersBoard({ data }: { data: Numbers }) {
  const [id, setId] = useState(data.areas[0]?.id ?? "");
  const area = useMemo(() => data.areas.find((a) => a.id === id) ?? data.areas[0], [data, id]);
  const since = data.since ? new Date(`${data.since}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : null;
  if (!area) return null;
  return (
    <section className="nb" aria-label="rival in numbers">
      <div className="g-label mb-3">rival in numbers<span className="g-label-n">All time, every server</span></div>
      <div className="nb-areas" role="tablist" aria-label="Area" data-noswipe>
        {data.areas.map((a) => {
          const Icon = iconOf(a.icon);
          return (
            <button key={a.id} type="button" role="tab" aria-selected={a.id === area.id} className={cn("nb-area", a.id === area.id && "nb-area-on")} onClick={() => setId(a.id)}>
              <span className="nb-area-top"><Icon strokeWidth={1.9} />{a.label}</span>
              <span className="nb-area-n">{a.headline ? short(a.headline.value) : "·"}</span>
            </button>
          );
        })}
      </div>
      <AreaPanel area={area} />
      <p className="nb-foot">
        Totals across every server rival is in. No server or person is named. Worked out by the bot every five minutes
        {area.id === "commands" && since ? `; commands have been counted since ${since}` : ""}. The same numbers are in Discord under <code className="g-code">/bot info</code>.
      </p>
    </section>
  );
}
