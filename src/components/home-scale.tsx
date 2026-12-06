// Under the servers going past on the homepage (hesis, 16:56 on 2026-11-23):
//   - ReachLine and ReachTyped: "N members across N servers" above the servers going past, and under them
//     a line that types itself, deletes itself and types the next: how big that crowd is, measured in
//     things people know (Wembley, The O2).
//   - ScaleDeck (since 17:28 the same day it sits further down, just above the reviews: HomeScale in
//     home-lean.tsx): two cards on a conveyor. The front one is "rival, to scale": the commands, the lines
//     of code, the size of the bot and its modules, each counted up and drawn to scale. Swipe up on it
//     (or press the button) and it rides up and away, and "about hesis" rides in from below: a line of
//     his own words, drawn like a Discord message, with a play button.
// Nothing here is typed in to look good. Members, servers and commands are the live stats; the size of
// the bot is measured (src/data/scale.ts says how and when); the status dot is read from Discord.
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ArrowUpRight, Boxes, FileCode2, HardDrive, Pause, Play, RotateCcw, Star, Terminal, Zap, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ABOUT } from "@/data/about";
import { SCALE, YARDSTICK } from "@/data/scale";
import { getRatingState } from "@/lib/ratings.functions";
import { numbersQuery } from "@/lib/queries";
import { ownerQuery, type OwnerStatus } from "@/lib/owner.functions";
import { fmt, guildIcon } from "@/lib/site";
import type { Stats } from "@/lib/discord.functions";

/* ------------------------------------------------------------------ small tools */

/** True while the element is on screen, so nothing animates where nobody is looking. */
function useSeen<T extends Element>(threshold = 0.35) {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver(([entry]) => setSeen(Boolean(entry?.isIntersecting)), { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, seen] as const;
}

function useCalm() {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setCalm(mq.matches);
    read();
    mq.addEventListener("change", read);
    return () => mq.removeEventListener("change", read);
  }, []);
  return calm;
}

/** 3.7, 5, 12: one decimal while it is small, none once it isn't, never a trailing ".0". */
const about = (n: number) => (n >= 10 ? fmt(Math.round(n)) : String(Math.round(n * 10) / 10));
const plural = (n: string, one: string, many: string) => (n === "1" ? one : many);

/* ------------------------------------------------------------------ reach */

/** The crowd, measured. Each line is arithmetic on the live member count, nothing more. */
function crowd(members: number, servers: number) {
  const lines: string[] = [];
  const wembleys = about(members / YARDSTICK.wembley);
  if (members >= YARDSTICK.wembley / 2) lines.push(`That's ${wembleys} Wembley ${plural(wembleys, "Stadium", "Stadiums")} with every seat full.`);
  const nights = Math.round(members / YARDSTICK.o2);
  if (nights >= 2) lines.push(`That's ${fmt(nights)} sold-out nights at The O2.`);
  const days = members / 86_400;
  if (days >= 1) lines.push(`Count them one a second and it takes ${about(days)} ${plural(about(days), "day", "days")}.`);
  if (servers > 0) lines.push(`That's about ${fmt(Math.round(members / servers))} members in every server.`);
  return lines;
}

/** One line that types itself, waits, deletes itself and types the next. Still while it is off screen. */
function Typed({ lines }: { lines: string[] }) {
  const [ref, seen] = useSeen<HTMLParagraphElement>(0.6);
  const calm = useCalm();
  const [at, setAt] = useState(0);
  const [shown, setShown] = useState(0);
  const [phase, setPhase] = useState<"type" | "hold" | "wipe">("type");
  const line = lines[at % Math.max(1, lines.length)] ?? "";
  useEffect(() => {
    if (!seen || lines.length === 0) return;
    if (calm) {
      // No typing for someone who asked for less motion: the whole line, changed every few seconds.
      setShown(line.length);
      const t = setTimeout(() => setAt((k) => (k + 1) % lines.length), 4_500);
      return () => clearTimeout(t);
    }
    let wait = 0;
    let next: () => void;
    if (phase === "type") {
      if (shown < line.length) { wait = 26 + (line[shown] === " " ? 22 : 0); next = () => setShown(shown + 1); }
      else { wait = 0; next = () => setPhase("hold"); }
    } else if (phase === "hold") {
      wait = 2_600;
      next = () => setPhase(lines.length > 1 ? "wipe" : "hold");
    } else if (shown > 0) {
      wait = 13;
      next = () => setShown(shown - 1);
    } else {
      wait = 320;
      next = () => { setAt((k) => (k + 1) % lines.length); setPhase("type"); };
    }
    const t = setTimeout(next, wait);
    return () => clearTimeout(t);
  }, [seen, calm, phase, shown, line, lines.length]);
  if (lines.length === 0) return null;
  return (
    <p ref={ref} className="sk-typed" aria-label={lines[0]}>
      <span aria-hidden>{line.slice(0, shown)}</span><i aria-hidden className="sk-caret" data-still={phase === "hold" ? "" : undefined} />
    </p>
  );
}

/**
 * "450,069 members across 200 servers", above the servers going past, and how big a crowd that is, typed
 * out under them (hesis, 17:39 on 2026-11-23: "remove the 'some of the servers running rival' and put the
 * stats above, and the put-in-perspective below"). Both are hidden until Discord has answered.
 */
export function ReachLine({ members, servers }: { members: number | null; servers: number | null }) {
  if (!members || !servers) return null;
  return <p className="sk-reach-line"><b>{fmt(members)}</b> members across <b>{fmt(servers)}</b> servers</p>;
}
export function ReachTyped({ members, servers }: { members: number | null; servers: number | null }) {
  const lines = useMemo(() => (members && servers ? crowd(members, servers) : []), [members, servers]);
  if (!members || !servers) return null;
  return <Typed lines={lines} />;
}

/* ------------------------------------------------------------------ the scale card */

/** A number that counts up from nothing each time its stage comes round. */
function Count({ value, run, digits = 0 }: { value: number; run: boolean; digits?: number }) {
  const calm = useCalm();
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (!run || calm) { setShown(value); return; }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      // A frame's timestamp can be from just before t0, which made k negative and the number flash below zero.
      const k = Math.min(1, Math.max(0, (now - t0) / 1_300));
      setShown(value * (1 - (1 - k) ** 4));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    setShown(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, run, calm]);
  return <span className="tabular-nums">{digits ? shown.toFixed(digits) : fmt(Math.round(shown))}</span>;
}

/** Every command as one dot, lit in order. Drawn on a canvas: two thousand dots are too many to be elements. */
function Dots({ count, run }: { count: number; run: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const calm = useCalm();
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || count <= 0) return;
    let raf = 0;
    const draw = (lit: number) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(3, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // The largest square cell that still fits every dot in the box.
      let cell = Math.sqrt((w * h) / count);
      let cols = Math.floor(w / cell);
      while (cols > 1 && Math.ceil(count / cols) * cell > h) { cell *= 0.985; cols = Math.floor(w / cell); }
      const rows = Math.ceil(count / cols);
      const left = (w - cols * cell) / 2;
      const top = (h - rows * cell) / 2;
      const r = Math.max(0.8, cell * 0.3);
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = i < lit ? "#c07d9e" : "#27252a";
        ctx.beginPath();
        ctx.arc(left + (i % cols) * cell + cell / 2, top + Math.floor(i / cols) * cell + cell / 2, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    if (!run || calm) { draw(count); } else {
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / 1_900);
        draw(Math.round(count * (1 - (1 - k) ** 2)));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    const again = () => draw(count);
    window.addEventListener("resize", again);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", again); };
  }, [count, run, calm]);
  return <canvas ref={ref} className="sk-dots" role="img" aria-label={`${fmt(count)} dots, one for each command`} />;
}

/** The code printed and stacked beside a ruler, with a phone standing next to it for size. */
function Stack({ pages }: { pages: number }) {
  // Office paper is a tenth of a millimetre thick, so a hundred pages make a centimetre.
  const cm = pages / 100;
  const top = Math.max(20, Math.ceil(cm / 5) * 5);
  const ticks = Array.from({ length: top / 5 + 1 }, (_, i) => i * 5);
  return (
    <div className="sk-stack" role="img" aria-label={`A stack of ${fmt(pages)} printed pages, ${about(cm)} centimetres tall, next to a phone`}>
      <div className="sk-ruler" aria-hidden>
        {ticks.map((t) => <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>{t ? `${t} cm` : "0"}</span>)}
      </div>
      <div className="sk-pile" aria-hidden><i style={{ height: `${(cm / top) * 100}%` }} /><em>{fmt(pages)} pages</em></div>
      <div className="sk-phone" aria-hidden><i style={{ height: `${(15 / top) * 100}%` }} /><em>a phone</em></div>
    </div>
  );
}

/** The twenty megabytes, split into what they are. */
function Split() {
  const total = SCALE.parts.reduce((sum, part) => sum + part.megabytes, 0);
  return (
    <div className="sk-split" role="img" aria-label={SCALE.parts.map((p) => `${p.label} ${p.megabytes} megabytes`).join(", ")}>
      <div className="sk-split-bar" aria-hidden>
        {SCALE.parts.map((part, i) => <i key={part.label} data-k={i} style={{ flexGrow: part.megabytes / total }} />)}
      </div>
      <ul aria-hidden>
        {SCALE.parts.map((part, i) => <li key={part.label}><i data-k={i} />{part.label}<b>{part.megabytes} MB</b></li>)}
      </ul>
    </div>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <div className="sk-stars" role="img" aria-label={`${value.toFixed(1)} out of 5`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return <span key={i} style={{ "--f": `${fill * 100}%`, animationDelay: `${i * 90}ms` } as CSSProperties}><Star aria-hidden /><Star aria-hidden /></span>;
      })}
    </div>
  );
}

type Stage = { id: string; tab: string; icon: LucideIcon; value: number; digits?: number; unit: string; art: ReactNode; note: string };

const STAGE_MS = 6_500;

function ScaleCard({ data, on, onNext }: { data: Stats; on: boolean; onNext: () => void }) {
  const { data: numbers } = useQuery(numbersQuery);
  const { data: rating } = useQuery({ queryKey: ["rating-state"], queryFn: () => getRatingState(), staleTime: 30_000 });
  const ran = numbers?.areas.find((area) => area.id === "commands")?.headline?.value;
  const [ref, seen] = useSeen<HTMLDivElement>(0.4);
  const calm = useCalm();
  const [at, setAt] = useState(0);
  // A stage picked by hand stays until the next one is due; the clock starts again from the pick.
  const [turn, setTurn] = useState(0);

  const stages = useMemo(() => {
    const pages = Math.round(SCALE.lines / YARDSTICK.linesPerPage);
    const hours = Math.round(data.commands / 60);
    const list: Stage[] = [
      {
        id: "commands", tab: "Commands", icon: Terminal, value: data.commands, unit: "commands",
        art: <Dots count={data.commands} run={on && seen && at === 0} />,
        note: `One dot each. Try one a minute and you're done in ${fmt(hours)} hours.`,
      },
      {
        id: "code", tab: "Code", icon: FileCode2, value: SCALE.lines, unit: "lines of code",
        art: <Stack pages={pages} />,
        note: `Printed, that's ${fmt(pages)} pages. Read a line a second and it takes ${Math.round(SCALE.lines / 3_600)} hours.`,
      },
      {
        id: "size", tab: "Size", icon: HardDrive, value: SCALE.megabytes, unit: "megabytes",
        art: <Split />,
        note: `The code alone is ${about(SCALE.characters / 1_000_000)} million characters: about ${Math.round(SCALE.characters / YARDSTICK.novel)} novels' worth of typing.`,
      },
      {
        id: "modules", tab: "Modules", icon: Boxes, value: SCALE.modules.length, unit: "modules",
        art: <ul className="sk-mods" aria-label="rival's modules">{SCALE.modules.map((name, i) => <li key={name} style={{ animationDelay: `${i * 34}ms` }}>{name}</li>)}</ul>,
        note: `Every one built for rival, in ${fmt(SCALE.files)} files. All of them come with the one bot.`,
      },
    ];
    if (typeof ran === "number" && ran > 0) {
      const shown = data.top.slice(0, 7);
      list.push({
        id: "use", tab: "In use", icon: Zap, value: ran, unit: "commands run",
        art: (
          <div className="sk-use" aria-hidden>
            {shown.map((g, i) => {
              const icon = guildIcon(g.id, g.icon, 64);
              return icon ? <img key={g.id} src={icon} alt="" loading="lazy" decoding="async" style={{ animationDelay: `${i * 70}ms` }} /> : <span key={g.id} style={{ animationDelay: `${i * 70}ms` }}>{g.name.slice(0, 2)}</span>;
            })}
            {data.servers !== null && data.servers > shown.length && <b style={{ animationDelay: `${shown.length * 70}ms` }}>+{fmt(data.servers - shown.length)}</b>}
          </div>
        ),
        note: data.servers === null ? "Counted by the bot itself, one command at a time." : `Counted by the bot itself, across ${fmt(data.servers)} servers.`,
      });
    }
    if (rating && rating.count > 0 && typeof rating.average === "number") {
      list.push({
        id: "rating", tab: "Rating", icon: Star, value: rating.average, digits: 1, unit: "out of 5",
        art: <Stars value={rating.average} />,
        note: `From ${fmt(rating.count)} ${rating.count === 1 ? "person who uses" : "people who use"} rival.`,
      });
    }
    return list;
  }, [data.commands, data.servers, data.top, ran, rating, on, seen, at]);

  const n = stages.length;
  const now = Math.min(at, n - 1);
  const running = on && seen && !calm;
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setAt((k) => (Math.min(k, n - 1) + 1) % n), STAGE_MS);
    return () => clearTimeout(t);
  }, [running, now, n, turn]);

  const stage = stages[now];
  if (!stage) return null;
  return (
    <div ref={ref} className="sk-card sk-scale">
      <div className="sk-head">
        <span className="sk-eyebrow">The numbers</span>
        <span className="sk-date">Measured {SCALE.measured}</span>
      </div>
      <div className="sk-tabs" role="tablist" aria-label="What to measure">
        {stages.map((s, i) => (
          <button key={s.id} type="button" role="tab" aria-selected={i === now} data-on={i === now ? "" : undefined} onClick={() => { setAt(i); setTurn((t) => t + 1); }}>
            <s.icon aria-hidden /><span>{s.tab}</span>
            {i === now && running && <i key={turn} aria-hidden style={{ animationDuration: `${STAGE_MS}ms` }} />}
          </button>
        ))}
      </div>
      <div className="sk-stage" role="tabpanel">
        <p className="sk-figure" key={`${stage.id}-figure`}><b><Count value={stage.value} run={on && seen} {...(stage.digits ? { digits: stage.digits } : {})} /></b><span>{stage.unit}</span></p>
        <div className="sk-art">
          {stages.map((s, i) => <div key={s.id} data-on={i === now ? "" : undefined} aria-hidden={i === now ? undefined : true}>{s.art}</div>)}
        </div>
        <p className="sk-note" key={`${stage.id}-note`}>{stage.note}</p>
      </div>
      <button type="button" className="sk-swap" onClick={onNext}>
        <ArrowUp aria-hidden /><span><b>Swipe up</b> to meet who made it</span>
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ about hesis */

const STATUS: Record<NonNullable<OwnerStatus>, string> = { online: "Online", idle: "Idle", dnd: "Do not disturb", offline: "Offline" };

/** Discord's status mark, drawn only from what Discord said: a disc, a crescent, a barred disc or a ring. */
function StatusDot({ status }: { status: OwnerStatus }) {
  if (!status) return null;
  return (
    <span className="sk-status" data-status={status} role="img" aria-label={`${STATUS[status]} on Discord`} title={`${STATUS[status]} on Discord`}>
      <svg viewBox="0 0 16 16" aria-hidden>
        {status === "online" && <circle cx="8" cy="8" r="8" />}
        {status === "idle" && <path d="M8 0a8 8 0 1 0 8 8A6.2 6.2 0 0 1 8 0Z" transform="rotate(-90 8 8)" />}
        {status === "dnd" && <path fillRule="evenodd" d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM4 6.2a1.8 1.8 0 0 0 0 3.6h8a1.8 1.8 0 0 0 0-3.6Z" />}
        {status === "offline" && <path fillRule="evenodd" d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0Zm0 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />}
      </svg>
    </span>
  );
}

/** How long a line stays up when there is no recording to follow: reading time, by its length. */
const readMs = (text: string) => 1_100 + text.split(/\s+/).length * 330;

function AboutCard({ on, onBack }: { on: boolean; onBack: () => void }) {
  const { data: status = null } = useQuery(ownerQuery);
  const calm = useCalm();
  const lines = ABOUT.lines;
  const [at, setAt] = useState(0);
  const [state, setState] = useState<"idle" | "playing" | "done">("idle");
  const [progress, setProgress] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const first = useRef(true);

  const total = useMemo(() => lines.reduce((sum, line) => sum + readMs(line.text), 0), [lines]);
  const starts = useMemo(() => {
    let t = 0;
    return lines.map((line) => { const s = t; t += readMs(line.text); return s; });
  }, [lines]);

  const stop = () => { audio.current?.pause(); };
  const play = () => {
    setAt(0);
    setProgress(0);
    setState("playing");
    if (ABOUT.audio) {
      // His own recording. The music player on the site goes quiet for it, as it does for the demo's voice.
      window.dispatchEvent(new Event("bounty:hush"));
      audio.current ??= new Audio(ABOUT.audio);
      audio.current.currentTime = 0;
      void audio.current.play().catch(() => setState("idle"));
    }
  };

  // With a recording, the lines follow it; without one, they follow the clock.
  useEffect(() => {
    if (state !== "playing") return;
    const el = ABOUT.audio ? audio.current : null;
    if (el) {
      const tick = () => {
        const t = el.currentTime;
        let k = 0;
        lines.forEach((line, i) => { if (typeof line.at === "number" ? t >= line.at : (t * 1000) / ((el.duration || total / 1000) * 1000) >= (starts[i] ?? 0) / total) k = i; });
        setAt(k);
        setProgress(el.duration ? t / el.duration : 0);
      };
      const end = () => { setProgress(1); setState("done"); };
      el.addEventListener("timeupdate", tick);
      el.addEventListener("ended", end);
      return () => { el.removeEventListener("timeupdate", tick); el.removeEventListener("ended", end); };
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = now - t0;
      if (t >= total) { setProgress(1); setState("done"); return; }
      let k = 0;
      starts.forEach((s, i) => { if (t >= s) k = i; });
      setAt(k);
      setProgress(t / total);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [state, lines, starts, total]);

  // The first time the card rides in, the lines play through by themselves (text only: sound waits for the button).
  useEffect(() => {
    if (!on) { stop(); if (state === "playing") setState("idle"); return; }
    if (first.current && !calm && !ABOUT.audio) { first.current = false; play(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  useEffect(() => () => stop(), []);

  const line = lines[Math.min(at, lines.length - 1)]?.text ?? "";
  const words = line.split(" ");
  const Icon = state === "playing" ? Pause : state === "done" ? RotateCcw : Play;
  return (
    <div className="sk-card sk-about">
      <div className="sk-head">
        <span className="sk-eyebrow">Who made rival</span>
        <button type="button" className="sk-back" onClick={onBack}><ArrowDown aria-hidden />The numbers</button>
      </div>
      <div className="sk-msg">
        <div className="sk-pfp">
          <img src={ABOUT.picture} alt="" width={56} height={56} loading="lazy" decoding="async" />
          <StatusDot status={status} />
        </div>
        <div className="sk-msg-body">
          <p className="sk-msg-top"><b>{ABOUT.name}</b><span>{ABOUT.role}</span></p>
          <p className="sk-line" key={`${at}-${state === "idle" ? "i" : "p"}`} aria-live="off">
            {words.map((word, i) => <span key={i} style={{ animationDelay: `${i * 55}ms` }}>{word}{i < words.length - 1 ? " " : ""}</span>)}
          </p>
        </div>
      </div>
      <div className="sk-player">
        <button
          type="button"
          className="sk-play"
          aria-label={state === "playing" ? "Pause" : state === "done" ? "Play again" : ABOUT.audio ? "Play hesis's message" : "Play hesis's message as text"}
          onClick={() => { if (state === "playing") { stop(); setState("idle"); } else play(); }}
        >
          <Icon aria-hidden />
        </button>
        <div className="sk-bar" aria-hidden><i style={{ transform: `scaleX(${state === "idle" ? 0 : progress})` }} /></div>
        <span className="sk-step tabular-nums" aria-hidden>{Math.min(at, lines.length - 1) + 1}/{lines.length}</span>
      </div>
      <p className="sk-sr">{lines.map((l) => l.text).join(" ")}</p>
      <div className="sk-bio">
        <p>{ABOUT.bio}</p>
        <div className="sk-links">
          {ABOUT.links.map((link) => <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<ArrowUpRight aria-hidden /></a>)}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the conveyor */

/**
 * The two cards share one cell, so the deck is as tall as the taller one. The one in front sits flat;
 * the other waits above or below, smaller and tipped back, like the next thing down a tunnel. A finger
 * moving up on the scale card drags it away and pulls "about hesis" up behind it; a finger moving down
 * on that one brings the numbers back. Anything else (a sideways swipe, a scroll the other way) is left
 * to the page. The buttons do the same for a mouse or a keyboard.
 */
export function ScaleDeck({ data }: { data: Stats }) {
  const [at, setAt] = useState<0 | 1>(0);
  const [drag, setDrag] = useState<number | null>(null);
  const deck = useRef<HTMLDivElement | null>(null);
  const live = useRef({ at, drag });
  live.current = { at, drag };

  useEffect(() => {
    const el = deck.current;
    if (!el) return;
    let from: { x: number; y: number } | null = null;
    let mine: boolean | null = null;
    const start = (e: TouchEvent) => {
      const t = e.touches[0];
      // The tabs, buttons and links keep their own taps; a drag that starts on them still counts.
      from = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
      mine = null;
    };
    const move = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!from || !t) return;
      const dx = t.clientX - from.x;
      const dy = t.clientY - from.y;
      if (mine === null) {
        if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
        const way = live.current.at === 0 ? dy < 0 : dy > 0;
        mine = way && Math.abs(dy) > Math.abs(dx);
      }
      if (!mine) return;
      if (e.cancelable) e.preventDefault();
      setDrag(live.current.at === 0 ? Math.min(0, dy) : Math.max(0, dy));
    };
    const end = () => {
      const d = live.current.drag;
      if (mine && d !== null && Math.abs(d) > 54) setAt(live.current.at === 0 ? 1 : 0);
      setDrag(null);
      from = null;
      mine = null;
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, []);

  // How far through the swap the finger has dragged, 0 to 1, for the cards to follow.
  const pull = drag === null ? 0 : Math.min(1, Math.abs(drag) / 260);
  const style = { "--pull": pull } as CSSProperties;
  return (
    <div className="sk" data-noswipe="">
      <div ref={deck} className="sk-deck" data-at={at} data-drag={drag === null ? undefined : ""} style={style}>
        <div className="sk-slide" data-slot="0" inert={at !== 0}><ScaleCard data={data} on={at === 0} onNext={() => setAt(1)} /></div>
        <div className="sk-slide" data-slot="1" inert={at !== 1}><AboutCard on={at === 1} onBack={() => setAt(0)} /></div>
      </div>
      <div className="sk-pips" role="tablist" aria-label="Card">
        <button type="button" role="tab" aria-selected={at === 0} aria-label="rival, to scale" data-on={at === 0 ? "" : undefined} onClick={() => setAt(0)} />
        <button type="button" role="tab" aria-selected={at === 1} aria-label="Who made rival" data-on={at === 1 ? "" : undefined} onClick={() => setAt(1)} />
      </div>
    </div>
  );
}
