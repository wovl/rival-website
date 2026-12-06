/**
 * A cover picture for every update (hesis, 2026-12-04: "some sort of gfx for these, all of them, just to show the
 * update as an image"). Drawn here from the update itself, so every release has one without anyone making a file:
 *   - two colours from the update's number (TONES), blended corner to corner;
 *   - one of six patterns (rings, stripes, dots, waves, blocks, a burst), also picked by the number;
 *   - a large icon for what the update is about, read from its title and tags (TOPICS, first match wins);
 *   - "#number", and on the bigger sizes the title along the foot, like an album cover.
 * Nothing in it is a real person, logo or someone else's artwork.
 */
import {
  AtSign, Bot, Cat, ChartColumn, Clapperboard, Coins, Gamepad2, Gem, Gift, Globe, Hand, LayoutDashboard, Mic, Music2,
  Palette, Search, Shield, ShoppingBag, Sparkles, Terminal, Ticket, Trophy, UserCheck, Wand2, Wrench, type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";

type U = { number: number; title: string; tags?: string[] };

/** What an update is about, from words in its title. The first line that matches gives the icon. */
const TOPICS: [RegExp, LucideIcon][] = [
  [/cat moves/i, Cat],
  [/is now rival|new logo|banner/i, Sparkles],
  [/roblox/i, Gamepad2],
  [/cinema|watch/i, Clapperboard],
  [/lyric|music|spotify|player/i, Music2],
  [/voice|vc\b/i, Mic],
  [/\bai\b|assistant|thinks|characters/i, Bot],
  [/shop|order/i, ShoppingBag],
  [/ticket/i, Ticket],
  [/antinuke|nuke|security|role guard|shield/i, Shield],
  [/lookup|biolink|search/i, Search],
  [/dashboard|members?\b|my server|server settings|profiles/i, LayoutDashboard],
  [/premium|free/i, Gem],
  [/arcade|raids|heists|games/i, Gamepad2],
  [/leaderboard|elo/i, Trophy],
  [/giveaway|gift/i, Gift],
  [/welcome|ping on join|applications/i, Hand],
  [/fake|generator|telegram|social/i, Wand2],
  [/stats|numbers|polls|activity/i, ChartColumn],
  [/username|name styles|style rival/i, AtSign],
  [/slash|command|controls/i, Terminal],
  [/website|site|bounty\.rest/i, Globe],
  [/role restore|restore/i, UserCheck],
  [/economy|swear|jar|coins/i, Coins],
  [/card|look|design|colour|meter|gifs/i, Palette],
  [/fix|sweep|steadier|sturdier/i, Wrench],
];
export function topicIcon(u: U): LucideIcon {
  const text = `${u.title} ${(u.tags ?? []).join(" ")}`;
  return TOPICS.find(([re]) => re.test(text))?.[1] ?? Sparkles;
}

// The same colours as the rest of the site (TONES in rival-home.tsx), kept here so the two files do not import each other.
const TONES = ["#0f766e", "#b4235a", "#1d4ed8", "#7c3aed", "#c2410c", "#15803d", "#0e7490", "#a16207", "#4338ca", "#b91c1c", "#0369a1", "#6d28d9", "#047857", "#9d174d", "#92400e", "#3f6212"];
const at = (i: number) => TONES[((i % TONES.length) + TONES.length) % TONES.length]!;

/** The six patterns, as SVG drawn over the colours in white at low strength. */
function Pattern({ kind }: { kind: number }) {
  const s = { fill: "none", stroke: "#fff", strokeWidth: 2 };
  switch (kind) {
    case 0: return <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">{[14, 28, 42, 56, 70, 84].map((r) => <circle key={r} cx="88" cy="12" r={r} {...s} />)}</svg>;
    case 1: return <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 18 - 60} 110 L${i * 18 + 10} -10`} {...s} strokeWidth={5} />)}</svg>;
    case 2: return <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">{Array.from({ length: 64 }, (_, i) => <circle key={i} cx={6 + (i % 8) * 12.5} cy={6 + Math.floor(i / 8) * 12.5} r={1.8 + ((i * 7) % 5) * 0.35} fill="#fff" />)}</svg>;
    case 3: return <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">{[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M-10 ${22 + i * 12} C 20 ${10 + i * 12}, 40 ${34 + i * 12}, 70 ${22 + i * 12} S 110 ${12 + i * 12}, 120 ${22 + i * 12}`} {...s} />)}</svg>;
    case 4: return <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><rect x="52" y="-6" width="60" height="60" rx="10" fill="#fff" /><rect x="-14" y="58" width="52" height="52" rx="10" fill="#fff" /><rect x="40" y="64" width="26" height="26" rx="6" {...s} /></svg>;
    default: return <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">{Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return <path key={i} d={`M30 70 L${30 + Math.cos(a) * 120} ${70 + Math.sin(a) * 120}`} stroke="#fff" strokeWidth={i % 2 ? 6 : 2} />; })}</svg>;
  }
}

/** size: "sm" a list thumbnail (number and icon), "md" a card, "lg" an update's own page (title along the foot). */
export function UpdateArt({ u, size = "md", className }: { u: U; size?: "sm" | "md" | "lg"; className?: string }) {
  const Icon = topicIcon(u);
  const a = at(u.number);
  const b = at(u.number * 7 + 3);
  const style = { "--ua-a": a, "--ua-b": b } as CSSProperties;
  return (
    <span className={`ua ua-${size}${className ? ` ${className}` : ""}`} style={style} aria-hidden>
      <span className="ua-pat"><Pattern kind={u.number % 6} /></span>
      <Icon className="ua-icon" strokeWidth={1.6} />
      <b className="ua-num">#{u.number}</b>
      {size !== "sm" && <span className="ua-title">{u.title}</span>}
    </span>
  );
}
