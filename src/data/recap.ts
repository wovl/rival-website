/**
 * What the recap (src/components/recap.tsx) says that is not read live: rival's looks over time and hesis's note.
 *
 * ERAS: every name and picture the bot has had, oldest first. Each line comes from the project's own records (the
 * bot's update log and change notes), with the date that record carries:
 *   - Lucky Star: the first logo, a Lucky Star picture cropped to a circle (the bot's CHANGES.md, "your Lucky Star
 *     logo"). It was the logo until 16 November 2026. The picture itself is a character from that show, so the card
 *     shows a plain star and the name, not the picture.
 *   - The bunny: update 35 "New look" (16 November) and 36 "New logo" (17 November): white and grey, no blue.
 *   - Just the word: 22 November. The bunny was taken off everywhere and the name stood alone, over the snowy purple
 *     mountains of update 56 "A new banner".
 *   - The cat: hesis's own drawing. The website's mascot from 25 November, the bot's picture from 27 November
 *     (update 83), on its panels from 30 November (update 98, "The cat moves in").
 *   - Santa cat: the bot's picture from 2 December.
 *   - rival: 4 December, update 111 "bounty is now rival".
 * Add, remove or reword a look here and the count on the "looks" slide follows by itself. Only pictures that are
 * rival's own go in `img`.
 */
export type Era = {
  name: string;
  /** The date as the card shows it. */
  when: string;
  line: string;
  /** What the bot was called then. */
  called: "bounty" | "rival";
  img?: string;
  /** Drawn in place of a picture. */
  glyph?: "star";
  /** How the picture sits on its card: a round profile picture, a mark on a dark tile, or a wide banner. */
  fit?: "round" | "mark" | "wide";
  /** The card's two colours. */
  tone: [string, string];
};

export const ERAS: Era[] = [
  { name: "Lucky Star", when: "until 16 November", line: "Where it started: a Lucky Star picture, cropped to a circle.", called: "bounty", glyph: "star", tone: ["#3b82f6", "#a78bfa"] },
  { name: "The bunny", when: "16 November", line: "A new look. White and grey everywhere, no blue.", called: "bounty", img: "/images/recap/bunny.png", fit: "mark", tone: ["#52525b", "#d4d4d8"] },
  { name: "Just the word", when: "22 November", line: "No logo at all. Only the name, over snowy purple mountains.", called: "bounty", img: "/images/recap/mountains.webp", fit: "wide", tone: ["#6d28d9", "#c4b5fd"] },
  { name: "The cat", when: "25 November", line: "A little dark cat that hesis drew himself.", called: "bounty", img: "/images/recap/cat.webp", fit: "round", tone: ["#9d5c75", "#f2df7a"] },
  { name: "Santa cat", when: "2 December", line: "The same cat, dressed for December.", called: "bounty", img: "/images/recap/santa-cat.webp", fit: "round", tone: ["#b91c1c", "#fca5a5"] },
  { name: "rival", when: "4 December", line: "A new name, and a silhouette lit in teal.", called: "rival", img: "/images/brand/rival-avatar.png", fit: "round", tone: ["#0f766e", "#6fd6cc"] },
];

/**
 * hesis's note near the end, in his own words (his message of 00:14 on 2026-12-05: "I feel like I don't deserve the
 * current development happening with rival, nearly said bounty there, and that I'm trying to make it the best
 * experience for anyone to enjoy"). Only tidied into sentences. Never add to it: when he wants more said, he says it.
 */
export const OWNER_NOTE = {
  name: "hesis",
  role: "Owner",
  img: "/images/pfp-hesis.jpg",
  lines: [
    "I feel like I don't deserve the development happening with rival right now.",
    "(Nearly said bounty there.)",
    "I'm trying to make it the best experience for anyone to enjoy.",
  ],
};

/**
 * The songs behind the recap, in the order they play (hesis, 01:03 on 2026-12-05, after the whole song in YouTube's
 * player turned out to mean a video on screen: "remove the video… just use more songs then… remove my moon my man,
 * put zeppelin, then the box, then pop out"). The site holds no music: the server looks each song up in Deezer's
 * public catalogue (then Apple's) and the page plays that catalogue's own 30-second preview, one song after the
 * next, round again from the first, with the song's name at the top and a link to it.
 *   - `artists`: who it must be by, tried in order.
 *   - Only Michael Jackson since 12:31 on 2026-12-05 (hesis: "remove all songs make it just play Michael Jackson
 *     songs"). The ten picked are his best known; earlier lists (My Moon My Man; Zeppelin, The Box, Pop Out; then
 *     Metallica first) are gone.
 */
export const RECAP_SONGS: { title: string; artists: string[] }[] = [
  { title: "Billie Jean", artists: ["Michael Jackson"] },
  { title: "Beat It", artists: ["Michael Jackson"] },
  { title: "Smooth Criminal", artists: ["Michael Jackson"] },
  { title: "Thriller", artists: ["Michael Jackson"] },
  { title: "Don't Stop 'Til You Get Enough", artists: ["Michael Jackson"] },
  { title: "Bad", artists: ["Michael Jackson"] },
  { title: "Rock with You", artists: ["Michael Jackson"] },
  { title: "The Way You Make Me Feel", artists: ["Michael Jackson"] },
  { title: "Wanna Be Startin' Somethin'", artists: ["Michael Jackson"] },
  { title: "Man in the Mirror", artists: ["Michael Jackson"] },
];
