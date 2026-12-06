// rival beside three other bots (hesis, 02:36 on 2026-11-23: "make a comparison page: greed.best,
// bleed.bot, stain.app"). The page's shape follows guns.lol's comparison pages.
//
// Rules for this file, because it makes claims about other people's products:
//   - Every statement about another bot comes from that bot's own site or docs, read on REVIEWED, and
//     the page lists those sources. Nothing is guessed: what a source does not say is written as
//     "not listed" or left out.
//   - Each page says where the other bot is the better choice, including the plain fact that rival is
//     the smaller, newer bot. Never remove those to make rival look better.
//   - Each bot's picture is shown beside its name only to identify it (hesis, 21:43 on 2026-11-24: "add the
//     bots logos to the comparisons"). It is read live from Discord (lib/bot-logos.functions.ts), never copied
//     here: `logo` says where. A bot account (`kind: "bot"`) only when its ID comes from an invite link on the
//     bot's own site or a listing that links to that site; otherwise the official support server its site
//     names (`kind: "guild"`). rival is not affiliated with any of them, and the small print says so.
//   - When one of these changes its price or features, update the row, the sources and REVIEWED together.
//   - rival's own figures (prices, limits, counts) are read from premium.json and commands.json in the
//     page, not typed here.

import { PREMIUM_ON } from "@/lib/premium-switch";

export const REVIEWED = "23 November 2026";

export type CompareRow = { category: string; bounty: string; other: string };
export type Rival = {
  slug: string;
  name: string;
  site: string;
  /** Where its picture is read from on Discord, by ID. Leave it out and only the name shows. */
  logo?: { kind: "bot" | "guild"; id: string };
  /** One or two lines for the index card. */
  blurb: string;
  /** The paragraph under the heading on the bot's own page. */
  intro: string;
  price: { amount: string; note: string; small: string };
  rows: CompareRow[];
  why: { title: string; text: string }[];
  fitBounty: string[];
  fitOther: string[];
  sources: { label: string; url: string }[];
};

/** Filled in by the page: {price} is rival's Premium price line, {commands} its command count, {servers} its live server count. */
/**
 * While Premium is off: rival's side says what is true now (free, nothing sold), rows and reasons that were about
 * rival's Premium are left out, and another bot's paid tier is called its "paid plan" so the word is not on the page.
 */
function withoutPremium(r: Rival): Rival {
  if (PREMIUM_ON) return r;
  const ours = (t: string) => t.replace("Free to add. Premium is optional: {price}.", "Free. Every command and every extra is included.");
  const theirs = (t: string) => t
    .replace(/Server Premium and User Premium/g, "paid server and user plans").replace(/Server Premium/g, "its paid server plan").replace(/User Premium/g, "its paid user plan")
    .replace(/Premium only/g, "Paid only").replace(/premium (features|options)/g, "paid $1").replace(/\bwithout Premium\b/g, "for free")
    .replace(/Premium perks/g, "paid perks").replace(/Premium ceilings/g, "paid-plan limits").replace(/docs: Premium/g, "docs: paid plans")
    .replace(/\bwhat Premium unlocks\b/g, "what its paid plans unlock").replace(/\bPremium\b/g, "a paid plan");
  const blurbs: Record<string, [string, string]> = {
    bleed: ["bleed is a paid bot: a server is bought in before it can use it. rival is free to add.", r.intro],
    greed: ["greed is free with no paid tier today. rival is free too, with a dashboard open to everyone.", "greed is a free all-in-one bot with a large footprint. rival is also free to add. The differences are the dashboard and the command list."],
    stain: ["stain is free with paid plans on top. rival is free, with nothing held back for payment.", "stain is a free all-in-one bot with paid server and user plans on top. rival is free throughout. Here is where the limits differ."],
  };
  const [blurb, intro] = blurbs[r.slug] ?? [r.blurb, r.intro];
  return {
    ...r, blurb: theirs(blurb), intro: theirs(intro),
    price: { amount: r.price.amount, note: theirs(r.price.note), small: theirs(r.price.small) },
    rows: r.rows.map((row) => ({ ...row, bounty: ours(row.bounty) })).filter((row) => !/premium/i.test(row.bounty)).map((row) => ({ ...row, other: theirs(row.other) })),
    why: r.why.filter((w) => !/rival Premium/.test(w.title + w.text) && !/^Premium that/.test(w.title) && w.title !== "Extras when you want them").map((w) => ({ title: theirs(w.title), text: theirs(w.text) })),
    fitBounty: r.fitBounty.filter((t) => !/premium/i.test(t)), fitOther: r.fitOther.map(theirs),
    sources: r.sources.map((x) => ({ ...x, label: theirs(x.label) })),
  };
}
const RAW_RIVALS: Rival[] = [
  {
    slug: "bleed",
    name: "bleed",
    site: "https://bleed.bot",
    logo: { kind: "bot", id: "593921296224747521" }, // the client_id in bleed.bot's own invite links
    blurb: "bleed is a paid bot: a server is bought in before it can use it. rival is free to add, with Premium as an optional extra.",
    intro: "bleed is a long-running paid bot used by some very large servers. rival covers the same ground (antinuke, VoiceMaster, music, integrations) and is free to add, with a dashboard open to everyone.",
    price: { amount: "$11.50 / month", note: "or $31.00 one-time", small: "No free version: bleed's FAQ says a server is whitelisted after payment." },
    rows: [
      { category: "Pricing model", bounty: "Free to add. Premium is optional: {price}.", other: "Paid only: $11.50 a month or $31.00 one-time." },
      { category: "Free to use", bounty: "Yes. The bot and its dashboard are free.", other: "No. Its FAQ says bleed is not available for free and public use." },
      { category: "How you pay", bounty: "Card, Apple Pay or Google Pay through Stripe.", other: "By opening a ticket in bleed's Discord server." },
      { category: "Commands", bounty: "{commands} commands and subcommands in the public list.", other: "\"Over 800+ commands\" on its homepage." },
      { category: "Dashboard", bounty: "Yes, open to everyone.", other: "Listed as \"Soon\" on its site." },
      { category: "Prefix and slash", bounty: "Both.", other: "Slash. Its site says prefix commands end on 21 December." },
      { category: "Security", bounty: "Antinuke with backups and restore, antiraid, automod, fake permissions.", other: "Anti-nuke, anti-raid, filters, fake permissions." },
      { category: "Voice and music", bounty: "VoiceMaster, music with a 24/7 channel and lyrics.", other: "Voicemaster, music with preset filters." },
      { category: "Integrations", bounty: "YouTube, Spotify, TikTok, Instagram, Last.fm and more.", other: "Last.fm, Spotify, Instagram, X, Pinterest, SoundCloud and TikTok." },
      { category: "Moving servers", bounty: "Premium moves to another server whenever you like.", other: "One transfer per subscription." },
      { category: "Text to speech", bounty: "Not available.", other: "Yes, with over 80 voices." },
    ],
    why: [
      { title: "Free to start", text: "Add rival and use it today. bleed needs a purchase before a server can use it." },
      { title: "A dashboard you can use now", text: "Set rival up from the dashboard on this site. bleed's dashboard is marked as coming soon." },
      { title: "Premium that moves with you", text: "rival Premium covers one server and can be moved whenever you like. bleed allows one transfer per subscription." },
    ],
    fitBounty: [
      "You want to try a bot before paying anything.",
      "You'd rather set things up from a dashboard than by command.",
      "You still want prefix commands alongside slash commands.",
    ],
    fitOther: [
      "You'd rather pay once ($31.00) than subscribe.",
      "You want a bot already running in very large servers: its site lists several with hundreds of thousands of members.",
      "You need text to speech, which rival does not have.",
    ],
    sources: [
      { label: "bleed homepage", url: "https://bleed.bot" },
      { label: "bleed FAQ", url: "https://bleed.bot/faq" },
      { label: "bleed commands", url: "https://bleed.bot/commands" },
    ],
  },
  {
    slug: "greed",
    name: "greed",
    site: "https://greed.best",
    logo: { kind: "guild", id: "130866078472470528" }, // greed's support server, which names greed.best as its site
    blurb: "greed is free with no paid tier today. rival is free too, with a dashboard open to everyone and an optional Premium.",
    intro: "greed is a free all-in-one bot with a large footprint. rival is also free to add. The differences are the dashboard, the command list, and that rival sells an optional Premium.",
    price: { amount: "Free", note: "no paid tier", small: "greed's FAQ says it currently has no premium features and plans to add premium options later." },
    rows: [
      { category: "Pricing model", bounty: "Free to add. Premium is optional: {price}.", other: "Free. Its FAQ says there are currently no premium features." },
      { category: "Commands", bounty: "{commands} commands and subcommands in the public list.", other: "\"Over 600 commands\" in 13 categories on its homepage." },
      { category: "Dashboard", bounty: "Yes, open to everyone.", other: "Its FAQ describes it as in beta with limited access, by application." },
      { category: "Prefix", bounty: "A comma by default, changeable. Slash commands too.", other: "A comma by default, changeable." },
      { category: "Security", bounty: "Antinuke with backups and restore, antiraid, automod, honeypot.", other: "Antinuke, antiraid and moderation." },
      { category: "Social feeds", bounty: "YouTube, Twitch, TikTok, Instagram, X, Pinterest and Reddit.", other: "Notifications and reposters for \"over 5\" social platforms." },
      { category: "Last.fm", bounty: "Yes: now playing, charts and leaderboards.", other: "Yes, with a global leaderboard." },
      { category: "Embeds", bounty: "An embed builder on the site and in Discord.", other: "A scripting system it says works with other bots' scripts." },
      { category: "Size", bounty: "{servers}", other: "\"Over 20,000 guilds\" on its homepage." },
    ],
    why: [
      { title: "A dashboard for everyone", text: "rival's dashboard is open to anyone who logs in with Discord. greed's FAQ says its dashboard is in beta with limited access." },
      { title: "A long command list", text: "rival lists {commands} commands and subcommands on this site, each with its usage line ready to copy." },
      { title: "Extras when you want them", text: "rival Premium adds bigger limits and extras for {price}. The core bot stays free without it." },
    ],
    fitBounty: [
      "You want to set things up from a dashboard today.",
      "You want feeds from seven platforms, Instagram and Reddit included.",
      "You want optional extras such as bigger limits and more AI.",
    ],
    fitOther: [
      "You want a bot with no paid tier at all.",
      "You want a bot already in tens of thousands of servers.",
      "You have embed scripts from other bots that you want to reuse.",
    ],
    sources: [
      { label: "greed homepage", url: "https://greed.best" },
      { label: "greed FAQ", url: "https://docs.greed.best/resources/faq" },
    ],
  },
  {
    slug: "stain",
    name: "stain",
    site: "https://stain.app",
    logo: { kind: "bot", id: "1446899871188516985" }, // stain's top.gg listing, which links stain.app and discord.gg/stain
    blurb: "stain and rival are both free with an optional Premium. They differ in what stays free and in what Premium unlocks.",
    intro: "stain is a free all-in-one bot with Server Premium and User Premium on top. rival works the same way. Here is where the free tiers and the limits differ.",
    price: { amount: "Free", note: "plus Server and User Premium", small: "stain's docs list what Premium unlocks but not its price. Boosting its support server gives User Premium." },
    rows: [
      { category: "Pricing model", bounty: "Free to add. Premium is optional: {price}.", other: "Free to add. Server Premium and User Premium; its docs don't list a price." },
      { category: "Commands", bounty: "{commands} commands and subcommands in the public list.", other: "1,370 commands on its homepage." },
      { category: "Dashboard", bounty: "Yes, open to everyone.", other: "Yes, called Studio." },
      { category: "Instagram feeds", bounty: "Free.", other: "Premium only: 0 free, 10 with Server Premium." },
      { category: "Antinuke restore", bounty: "Free. Backups every few hours, restored on command.", other: "Server Premium. Rebuilds from 7-day snapshots." },
      { category: "Server backups", bounty: "{backups}", other: "User Premium: up to 10." },
      { category: "Autoresponders", bounty: "{autoresponders}", other: "50 free, 300 with Server Premium." },
      { category: "AI", bounty: "{ai}", other: "Free with a top.gg vote every 12 hours; no vote with User Premium." },
      { category: "Prefix", bounty: "A comma by default, changeable. Slash commands too.", other: "A comma by default, changeable." },
      { category: "Size", bounty: "{servers}", other: "9,471 servers on its homepage." },
    ],
    why: [
      { title: "Instagram feeds without Premium", text: "rival posts new Instagram posts to a channel for free. stain's docs list Instagram feeds as Premium only." },
      { title: "Antinuke restore is free", text: "rival backs every server up every few hours and puts channels and roles back for free. stain's docs put antinuke restore under Server Premium." },
      { title: "No voting", text: "rival's AI has no daily limit and never asks for a vote. stain's docs say its AI needs a top.gg vote every 12 hours unless you have User Premium." },
    ],
    fitBounty: [
      "You want Instagram feeds without paying.",
      "You want antinuke backups and restore in the free bot.",
      "You'd rather not vote for a bot to use its AI.",
    ],
    fitOther: [
      "You want a bot already in thousands of servers.",
      "You want higher Premium ceilings in places, such as 300 autoresponders.",
      "You'd like Premium perks for boosting a support server instead of paying.",
      "You want features rival doesn't have, such as punishment appeals and activity streaks.",
    ],
    sources: [
      { label: "stain homepage", url: "https://stain.app" },
      { label: "stain docs: Premium", url: "https://docs.stain.app/premium/overview" },
      { label: "stain docs: Introduction", url: "https://docs.stain.app/introduction" },
    ],
  },
];
export const RIVALS: Rival[] = RAW_RIVALS.map(withoutPremium);

export const rivalBySlug = (slug: string) => RIVALS.find((r) => r.slug === slug) ?? null;
