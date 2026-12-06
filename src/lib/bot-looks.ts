import type { CSSProperties } from "react";

/**
 * How rival looks in a server is up to that server: /botprofile avatar gives it a picture and
 * /botprofile color a name style. The message previews on the site each show a different one, so
 * the site shows that instead of one fixed face.
 *
 * The pictures (public/images/looks) are drawn for rival and belong to it. The name styles are the
 * bot's real ones, HOLOGRAPHIC and PRESETS in its dist/modules/utility/commands/botprofile.js: copy
 * a change there across.
 */
export type BotLook = { key: string; style: string; face: string; stops: string[]; name: CSSProperties };

const look = (key: string, style: string, ...stops: string[]): BotLook => ({
  key, style, stops,
  face: `/images/looks/${key}.svg?v=1`,
  name: { backgroundImage: `linear-gradient(90deg, ${stops.join(", ")})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" },
});

const MOON = look("moon", "holographic", "#a9c9ff", "#ffbbec", "#ffc3a0");

export const BOT_LOOKS: BotLook[] = [
  MOON,
  look("heart", "candy", "#ff0080", "#7928ca"),
  look("eye", "ocean", "#2193b0", "#6dd5ed"),
  look("flame", "fire", "#f12711", "#f5af19"),
  look("spark", "galaxy", "#7f00ff", "#e100ff"),
  look("ghost", "ice", "#83a4d4", "#b6fbff"),
  look("blade", "toxic", "#56ab2f", "#a8e063"),
  look("skull", "blood", "#8e0e00", "#ff4b2b"),
];

/**
 * rival as it really looks: its own Discord picture and a plain white name (hesis, 23:05 on 2026-11-27: on the docs
 * "make it use rival's real pfp and just normal colored embed and name"). The different looks above are kept for
 * anything that wants to show what /botprofile can do, but message previews no longer take turns through them.
 */
export const REAL_LOOK: BotLook = { key: "real", style: "default", stops: [], face: "/images/brand/rival-avatar-256.webp?v=1", name: { color: "#f2f3f5" } };

/** The look for a message preview: always the real one now (the number is ignored). */
export const botLook = (_n?: number): BotLook => REAL_LOOK;
