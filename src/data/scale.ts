// How big rival's bot is, for the "rival, to scale" card under the homepage hero (hesis, 16:56 on
// 2026-11-23: "an animation of how big the numbers are in rival, commands, how big the bot file is,
// how many commands and lines of code there are, and just put to scale how big rival is").
//
// These are measurements, not live readings: they were counted from the bot's repository
// (h3sis/bountybot, main at 5db5439) on the date below, and the card says so. Count them again when
// the bot grows:
//   files      find dist -name '*.js' | wc -l
//   lines      find dist -name '*.js' -print0 | xargs -0 cat | wc -l
//   characters find dist -name '*.js' -print0 | xargs -0 cat | wc -c
//   megabytes  du -sm dist assets drizzle   (the code, its artwork and the database files)
//   modules    ls dist/modules
// The number of commands is not here: it is the length of commands.json, read live with the stats.
export const SCALE = {
  measured: "23 November 2026",
  files: 287,
  lines: 92_576,
  characters: 5_078_333,
  megabytes: 20,
  parts: [
    { label: "Code", megabytes: 7 },
    { label: "Artwork", megabytes: 11 },
    { label: "Database", megabytes: 2 },
  ],
  modules: [
    "moderation", "tickets", "music", "leveling", "voicemaster", "logging", "giveaways", "economy", "verification", "greetings",
    "invites", "community", "lookups", "utility", "fun", "lastfm", "feeds", "autopost", "polls", "sticky",
    "onboarding", "applications", "aesthetic", "ai", "helper", "stats", "premium", "dashboard",
  ],
} as const;

/** What the comparisons are measured against. Each is a plain, checkable figure. */
export const YARDSTICK = {
  /** Wembley Stadium's seats. */
  wembley: 90_000,
  /** The O2 arena's capacity for a show. */
  o2: 20_000,
  /** Lines on one printed page of code. */
  linesPerPage: 50,
  /** Characters in a novel of about 90,000 words. */
  novel: 500_000,
} as const;
