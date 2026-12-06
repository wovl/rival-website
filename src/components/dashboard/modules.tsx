import { RobloxBinds, RobloxDeny, RobloxPanel, ShopItems, ShopOrders, SwearTop } from "./extras";
import { PREMIUM_ON } from "@/lib/premium-switch";
/**
 * Settings pages backed by the bot's /guilds/:id/modules/:name API. Each page is a spec (what to show, in
 * greed's toggle-row style) that mirrors the bot's own field rules, so nothing here can save a value the
 * bot would refuse, and nothing is shown that the bot does not actually use.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Settings2 } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { botApi } from "@/lib/bot-api";
import { Empty, Panel, Row, SectionLabel, Seg, Toggle, rich } from "@/components/g";
import { findTab } from "./nav";
import { ChannelSelect, IdPicker, Loading, NumberField, PageHead, Problem, RoleSelect, SaveFoot, SlideField, WordsInput, useBotGuild, type BotGuild } from "./kit";
import { LevelRewards, XpBoard } from "./lists";
import { GreetCardDesigner } from "./looks";
import { cn } from "@/lib/utils";

type Config = Record<string, unknown>;
type Field =
  | { k: string; t: "bool"; label: string; desc?: string }
  | { k: string; t: "channel"; label: string; desc?: string; kind?: "text" | "voice" | "category"; none?: string }
  | { k: string; t: "role"; label: string; desc?: string; none?: string }
  | { k: string; t: "roles" | "channels"; label: string; desc?: string; textOnly?: boolean }
  | { k: string; t: "int"; label: string; desc?: string; unit?: string; min: number; max: number; scale?: number; premium?: boolean }
  | { k: string; t: "text"; label: string; desc?: string; max: number; long?: boolean; placeholder?: string }
  | { k: string; t: "enum"; label: string; desc?: string; options: [string, string][] }
  | { k: string; t: "hex"; label: string; desc?: string }
  | { k: string; t: "words"; label: string; desc?: string; placeholder: string; limit?: string }
  | { k: string; t: "thresholds"; label: string; desc?: string }
  | { k: string; t: "trust"; label: string; desc?: string }
  | { k: string; t: "modules"; label: string; desc?: string };
type Group = { label: string; tab?: string; fields: Field[] };
type Master = { on: string; off: string; desc: string; stat?: (c: Config) => ReactNode };
type Section = {
  id: string; label: string; module: string; intro?: string; master?: Master; groups: Group[];
  /** A button that makes the bot do it once now (a test ping), with what it answered shown as a toast. */
  action?: { title: string; desc: string; label: string; busy: string; path: string };
  /** What to show before it exists, when the bot will not create it from here. */
  setup?: { title: string; text: string; action?: { label: string; path: string } };
  extraTabs?: { id: string; label: string; render: (guildId: string, guild?: BotGuild) => ReactNode }[];
};

const MODULE_INFO: Record<string, string> = {
  Moderation: "Ban, kick, timeout, warn, jail, purge and case history.",
  Utility: "Reminders, polls, calculators, translations and other everyday tools.",
  Lookups: "Profiles, avatars, banners and server info.",
  Fun: "Games, generators, quotes and image fun.",
  Economy: "Coins, the bank, gambling and the shop.",
  Roleplay: "Hugs, pats and the rest of the roleplay actions.",
  Aesthetic: "Fonts, colours and aesthetic text tools.",
  Giveaways: "Running giveaways with buttons or reactions.",
  LastFM: "Now playing, charts and Last.fm leaderboards.",
  Tickets: "Support panels and ticket channels.",
  VoiceMaster: "Join-to-create voice channels.",
};
const PLACEHOLDERS = "Use {user}, {user.name}, {guild.name}, {guild.count} and {guild.count.ordinal}.";
// The bot's rules (its modules/moderation/antinuke/config.js), in its order.
const ANTINUKE_LABELS: Record<string, string> = {
  channel_delete: "Channels deleted", channel_create: "Channels created", channel_update: "Channels edited",
  role_delete: "Roles deleted", role_create: "Roles created", role_update: "Roles edited", dangerous_perms: "Dangerous permissions given",
  ban: "Members banned", kick: "Members kicked", prune: "Members pruned", bot_add: "Bots added", webhook_create: "Webhooks created",
  emoji_delete: "Emojis and stickers deleted", guild_update: "Server name or icon changed", integration: "Integrations added",
  automod: "AutoMod switched off", mass_mention: "@everyone pings",
};

const greet = (kind: "welcome" | "goodbye" | "boost"): Section => ({
  id: kind, module: kind, label: kind === "welcome" ? "Welcome" : kind === "goodbye" ? "Goodbye" : "Boosts",
  master: {
    on: kind === "welcome" ? "Welcoming new members" : kind === "goodbye" ? "Saying goodbye" : "Thanking boosters",
    off: kind === "welcome" ? "Welcome messages are off" : kind === "goodbye" ? "Goodbye messages are off" : "Boost messages are off",
    desc: kind === "welcome" ? "Post a message in a channel whenever someone joins." : kind === "goodbye" ? "Post a message whenever someone leaves." : "Post a thank-you whenever someone boosts the server.",
  },
  groups: [
    { label: "Message", fields: [
      { k: "channelId", t: "channel", label: "Channel", none: "Pick a channel" },
      { k: "content", t: "text", label: "Message", desc: PLACEHOLDERS, max: 2000, long: true, placeholder: kind === "welcome" ? "Welcome to {guild.name}, {user}! You're our {guild.count.ordinal} member." : kind === "goodbye" ? "{user.name} has left. We're now {guild.count}." : "Thank you for boosting, {user}!" },
      { k: "deleteAfter", t: "int", label: "Delete after", desc: "Remove the message after a while. 0 keeps it.", unit: "seconds", min: 0, max: 3600 },
    ] },
    ...(kind === "welcome" ? [
      { label: "Join DM", fields: [
        { k: "dmEnabled", t: "bool", label: "Message new members", desc: "Send every newcomer a direct message as well." },
        { k: "dmContent", t: "text", label: "DM message", desc: PLACEHOLDERS, max: 2000, long: true, placeholder: "Hey {user.name}, welcome to {guild.name}!" },
      ] } as Group,
      { label: "Auto roles", fields: [{ k: "autoRoleIds", t: "roles", label: "Give these roles on join", desc: "rival needs a role above these to hand them out." }] } as Group,
    ] : []),
  ],
  // The picture card under the message, designed with the bot drawing the preview (looks.tsx).
  extraTabs: [{ id: "card", label: "Picture card", render: (id) => <GreetCardDesigner guildId={id} kind={kind} /> }],
});

/** `,pingonjoin`: the same rules as the command (the bot checks them: text channels it can post in, {user} in the message, 0 to 60 seconds). */
const joinPing: Section = {
  id: "pingonjoin", module: "pingonjoin", label: "Ping on join",
  master: {
    on: "Pinging new members", off: "Ping on join is off",
    desc: "Mention each new member in the channels you pick, then delete the mention a few seconds later. They get the notification and a reason to open the channel, and nobody else sees a wall of pings.",
  },
  groups: [
    { label: "Ping", fields: [
      { k: "channelIds", t: "channels", textOnly: true, label: "Channels to ping in", desc: "Rules, roles, introductions: wherever a newcomer should look first. Up to 10." },
      { k: "content", t: "text", label: "Message", desc: "Leave it empty for just the mention. It needs {user} in it, or nobody gets pinged. " + PLACEHOLDERS, max: 1000, long: true, placeholder: "{user}" },
      { k: "deleteAfter", t: "int", label: "Delete after", desc: "How long the mention stays. 0 keeps it.", unit: "seconds", min: 0, max: 60 },
    ] },
  ],
  action: { title: "Try it", desc: "rival pings you in the saved channels, exactly as it would a new member. Save your changes first.", label: "Send a test ping", busy: "Pinging…", path: "pingonjoin/test" },
};

const PAGES: Record<string, Section[]> = {
  general: [{
    id: "general", module: "general", label: "General",
    groups: [
      { label: "Commands", fields: [{ k: "prefix", t: "text", label: "Prefix", desc: "Typed commands start with this, like `,ban`. Slash commands always work.", max: 8 }] },
      { label: "Look", fields: [
        { k: "cardStyle", t: "enum", label: "Reply style", desc: "Cards are Discord's newer layout (Components V2). Classic embeds have the coloured side stripe in your embed colour. Messages already sent keep their look.", options: [["cards", "Cards"], ["embeds", "Classic embeds"]] },
        { k: "embedColor", t: "hex", label: "Embed colour", desc: "The side colour on rival's embeds here. Members can still pick their own in /settings." },
        { k: "footerText", t: "text", label: "Footer text", desc: "A line under rival's embeds. Leave it empty for none.", max: 128 },
        { k: "timestampStyle", t: "enum", label: "Times", desc: "How times show up in rival's messages.", options: [["relative", "In 5 min"], ["short", "Short"], ["long", "Long"], ["none", "Hidden"]] },
      ] },
      { label: "Listing", fields: [{ k: "showOnSite", t: "bool", label: "Show on rival.cx", desc: "List this server among the servers using rival on the website." }] },
      { label: "Modules", fields: [{ k: "disabledModules", t: "modules", label: "Modules" }] },
    ],
  }],
  moderation: [{
    id: "moderation", module: "moderation", label: "Moderation",
    groups: [
      { label: "Jail", fields: [
        { k: "jailRoleId", t: "role", label: "Jail role", desc: "Given by `,jail`. It should only be able to see the jail channel." },
        { k: "jailChannelId", t: "channel", label: "Jail channel", desc: "Where jailed members can still talk to staff." },
      ] },
      { label: "Punishments", fields: [{ k: "dmOnPunish", t: "bool", label: "Message members when they're punished", desc: "rival DMs the reason and the server when it warns, times out, kicks or bans someone." }] },
    ],
  }],
  antinuke: [{
    id: "antinuke", module: "antinuke", label: "Antinuke",
    master: { on: "The rules are on", off: "The rules are off", desc: "Stops anyone who deletes, makes or edits channels and roles, gives out dangerous permissions, bans, kicks, adds bots or webhooks, renames the server or pings @everyone too fast. The nuke shield below works either way." },
    groups: [
      { label: "Limits", fields: [
        { k: "thresholds", t: "thresholds", label: "How many before rival steps in", desc: "Per person, inside the time window. The first one counts: 1 means straight away. Leave a box empty to turn that rule off." },
        { k: "windowSeconds", t: "int", label: "Time window", desc: "Actions are counted over this many seconds.", unit: "seconds", min: 5, max: 600 },
      ] },
      { label: "Nuke shield", fields: [
        { k: "shield", t: "bool", label: "Spot a nuke and stop it", desc: "On for every server. When someone deletes 5 channels or roles in a minute, makes 10 channels, removes 10 members, makes 5 webhooks or floods @everyone, rival stops them and deletes what they made." },
        { k: "autoRestore", t: "bool", label: "Put the server back after a nuke", desc: "Remakes the channels and roles they deleted, with their permissions, and gives people their roles back. rival backs the server up every few hours for this." },
        { k: "pingLimit", t: "int", label: "@everyone pings that count as a nuke", desc: "In one channel, within a minute.", unit: "pings", min: 3, max: 50 },
      ] },
      { label: "Response", fields: [
        { k: "punishment", t: "enum", label: "When someone goes over", options: [["ban", "Ban"], ["kick", "Kick"], ["quarantine", "Quarantine"], ["strip", "Remove roles"], ["log", "Only log"]] },
        { k: "logChannelId", t: "channel", label: "Log channel", desc: "Where rival reports what it did." },
        { k: "pingRoleId", t: "role", label: "Ping role", desc: "Pinged in the log channel when antinuke acts." },
      ] },
      { label: "Trusted", fields: [{ k: "whitelistIds", t: "trust", label: "Trusted roles and members", desc: "Antinuke never acts against these. The owner is always trusted." }] },
    ],
  }],
  automod: [{
    id: "automod", module: "automod", label: "Auto moderation",
    master: { on: "Auto moderation is on", off: "Auto moderation is off", desc: "rival deletes messages that break the rules below, then does what you pick under Response." },
    groups: [
      { tab: "Filters", label: "Links", fields: [
        { k: "invites", t: "bool", label: "Block Discord invites", desc: "Invites to other servers." },
        { k: "links", t: "bool", label: "Block links", desc: "Every link, except the sites below." },
        { k: "allowedDomains", t: "words", label: "Allowed sites", desc: "Links to these always get through.", placeholder: "youtube.com" },
      ] },
      { tab: "Filters", label: "Words", fields: [{ k: "words", t: "words", label: "Blocked words", desc: "Messages containing any of these are removed.", placeholder: "Type a word and press Enter", limit: "automodWords" }] },
      { tab: "Spam", label: "Spam", fields: [
        { k: "spamMessages", t: "int", label: "Messages in a row", desc: "This many messages inside the window counts as spam. 0 turns it off.", unit: "messages", min: 0, max: 30 },
        { k: "spamSeconds", t: "int", label: "Spam window", unit: "seconds", min: 2, max: 60 },
        { k: "maxMentions", t: "int", label: "Mention limit", desc: "Most people one message may ping. 0 turns it off.", unit: "mentions", min: 0, max: 50 },
        { k: "capsPercent", t: "int", label: "Caps limit", desc: "Share of capital letters before a message is removed. 0 turns it off.", unit: "%", min: 0, max: 100 },
      ] },
      { tab: "Spam", label: PREMIUM_ON ? "Premium filters" : "More filters", fields: [
        { k: "maxEmojis", t: "int", label: "Emoji limit", desc: "0 turns it off.", unit: "emoji", min: 0, max: 100, premium: true },
        { k: "maxLines", t: "int", label: "Line limit", desc: "0 turns it off.", unit: "lines", min: 0, max: 100, premium: true },
        { k: "minAccountAgeDays", t: "int", label: "New account filter", desc: "Remove messages from accounts younger than this. 0 turns it off.", unit: "days", min: 0, max: 365, premium: true },
      ] },
      { tab: "Response", label: "Action", fields: [
        { k: "action", t: "enum", label: "What rival does", options: [["delete", "Delete"], ["warn", "Delete and warn"], ["timeout", "Delete and time out"]] },
        { k: "timeoutMinutes", t: "int", label: "Timeout length", unit: "minutes", min: 1, max: 10080 },
        { k: "logChannelId", t: "channel", label: "Log channel" },
      ] },
      { tab: "Response", label: "Exceptions", fields: [
        { k: "exemptRoleIds", t: "roles", label: "Roles it ignores" },
        { k: "exemptChannelIds", t: "channels", label: "Channels it ignores" },
      ] },
    ],
  }],
  honeypot: [{
    id: "honeypot", module: "honeypot", label: "Honeypot",
    master: { on: "The trap is set", off: "The trap is off", desc: "Make a channel nobody should type in. Anyone who posts there (spam bots, mostly) is caught straight away. Staff with Manage Messages are never caught.", stat: (c) => typeof c["caught"] === "number" ? <><b className="font-display text-[34px] font-bold text-[#ececee]">{(c["caught"] as number).toLocaleString()}</b> caught</> : null },
    groups: [
      { label: "Trap", fields: [
        { k: "channelId", t: "channel", label: "Trap channel", none: "Pick a channel" },
        { k: "action", t: "enum", label: "What happens to them", options: [["ban", "Ban"], ["kick", "Kick"], ["timeout", "Time out"]] },
        { k: "deleteMessage", t: "bool", label: "Delete what they posted" },
        { k: "minAccountAgeDays", t: "int", label: "Only accounts younger than", desc: "0 catches every account.", unit: "days", min: 0, max: 365 },
        { k: "logChannelId", t: "channel", label: "Log channel" },
      ] },
    ],
  }],
  verification: [{
    id: "verification", module: "verification", label: "Join gate",
    setup: { title: "Post the verify panel first", text: "Run `/verification setup` in your server. It posts the panel with the button; after that every setting lives here." },
    groups: [
      { label: "Gate", fields: [
        { k: "roleId", t: "role", label: "Verified role", desc: "Given when someone presses the button.", none: "Pick a role" },
        { k: "minAccountAgeDays", t: "int", label: "Minimum account age", desc: "Younger accounts can't verify. 0 lets everyone through.", unit: "days", min: 0, max: 365 },
        { k: "logChannelId", t: "channel", label: "Log channel" },
      ] },
      { label: "Panel", fields: [
        { k: "title", t: "text", label: "Title", max: 256 },
        { k: "description", t: "text", label: "Description", max: 2000, long: true },
        { k: "buttonLabel", t: "text", label: "Button label", max: 64 },
      ] },
    ],
  }],
  voicemaster: [{
    id: "voicemaster", module: "voicemaster", label: "VoiceMaster",
    master: { on: "VoiceMaster is on", off: "VoiceMaster is paused", desc: "Joining the Join to create channel gives each person their own voice channel to run." },
    setup: { title: "Set VoiceMaster up", text: "rival makes a Voice channels category, a Join to create channel and a voice-controls channel with the panel. It needs Manage Channels.", action: { label: "Set it up", path: "voicemaster/setup" } },
    groups: [
      { label: "New channels", fields: [
        { k: "nameTemplate", t: "text", label: "Channel name", desc: "Use {user}, {user.name} or {game}.", max: 64 },
        { k: "defaultLimit", t: "int", label: "User limit", desc: "0 means no limit.", unit: "people", min: 0, max: 99 },
        { k: "defaultBitrate", t: "int", label: "Bitrate", unit: "kbps", min: 8000, max: 384000, scale: 1000 },
        { k: "emptyGraceSeconds", t: "int", label: "Delete empty channels after", unit: "seconds", min: 0, max: 120 },
      ] },
      { label: "Owners", fields: [
        { k: "autoTransferOwner", t: "bool", label: "Hand over when the owner leaves", desc: "The channel goes to someone still in it." },
        { k: "persistUserSettings", t: "bool", label: "Remember each person's settings", desc: "Name, limit and lock come back next time they make a channel." },
      ] },
    ],
  }],
  starboard: [{
    id: "starboard", module: "starboard", label: "Starboard",
    master: { on: "The starboard is on", off: "The starboard is off", desc: "Messages that get enough stars are reposted in your starboard channel." },
    groups: [{ label: "Board", fields: [
      { k: "channelId", t: "channel", label: "Starboard channel", none: "Pick a channel" },
      { k: "emoji", t: "text", label: "Emoji", desc: "The reaction that counts as a star.", max: 64 },
      { k: "threshold", t: "int", label: "Stars needed", unit: "stars", min: 1, max: 50 },
      { k: "allowSelfStar", t: "bool", label: "Count people starring their own messages" },
      { k: "allowNsfw", t: "bool", label: "Allow messages from NSFW channels" },
    ] }],
  }],
  leveling: [{
    id: "leveling", module: "leveling", label: "Settings",
    master: { on: "Leveling is on", off: "Leveling is off", desc: "Members earn XP for chatting and level up as they go." },
    groups: [
      { label: "XP", fields: [
        { k: "xpPerMessage", t: "int", label: "XP per message", unit: "XP", min: 1, max: 100 },
        { k: "cooldownSeconds", t: "int", label: "Cooldown", desc: "Messages inside this gap earn nothing.", unit: "seconds", min: 0, max: 3600 },
        { k: "noXpChannelIds", t: "channels", label: "No XP in these channels" },
        { k: "noXpRoleIds", t: "roles", label: "No XP for these roles" },
      ] },
      { label: "Level ups", fields: [
        { k: "announce", t: "bool", label: "Announce level-ups" },
        { k: "announceChannelId", t: "channel", label: "Announcement channel", none: "Where they're chatting" },
        { k: "announceMessage", t: "text", label: "Level-up message", desc: "Use {user} and {level}.", max: 500, long: true, placeholder: "GG {user}, you reached level {level}!" },
        { k: "stackRoles", t: "bool", label: "Keep lower reward roles", desc: "Off: members only keep their highest reward." },
      ] },
    ],
    extraTabs: [
      { id: "rewards", label: "Rewards", render: (id, guild) => <LevelRewards guildId={id} guild={guild} /> },
      { id: "board", label: "Leaderboard", render: (id) => <XpBoard guildId={id} /> },
    ],
  }],
  counting: [{
    id: "counting", module: "counting", label: "Counting",
    master: { on: "Counting is on", off: "Counting is off", desc: "Members count up together, one message at a time.", stat: (c) => typeof c["current"] === "number" ? <><b className="font-display text-[34px] font-bold text-[#ececee]">{(c["current"] as number).toLocaleString()}</b> so far{typeof c["record"] === "number" ? ` · record ${(c["record"] as number).toLocaleString()}` : ""}</> : null },
    groups: [{ label: "Channel", fields: [
      { k: "channelId", t: "channel", label: "Counting channel", none: "Pick a channel" },
      { k: "resetOnFail", t: "bool", label: "Start again after a mistake" },
      { k: "alternate", t: "bool", label: "No counting twice in a row" },
    ] }],
  }],
  // ModMail (`modmail …`), 2026-12-05: members DM rival and a private staff channel opens. Saved replies are an extra tab.
  modmail: [{
    id: "modmail", module: "modmail", label: "ModMail",
    master: { on: "ModMail is on", off: "ModMail is off", desc: "Members DM rival to reach your staff. A private channel opens and whatever staff type there goes back to them by DM. `,modmail setup` makes the category and log channel for you." },
    groups: [
      { label: "Where it opens", fields: [
        { k: "categoryId", t: "channel", kind: "category", label: "Category", desc: "New conversations open as channels here. Staff need to be able to see it.", none: "No category" },
        { k: "staffRoleIds", t: "roles", label: "Staff roles", desc: "They see and answer ModMail. People with Manage Messages always can." },
        { k: "logChannelId", t: "channel", label: "Log channel", desc: "Each closed conversation is posted here with its transcript link.", none: "Don't log" },
        { k: "channelName", t: "text", label: "Channel name", desc: "Use {user} and {number}.", max: 64, placeholder: "{user}" },
        { k: "pingStaff", t: "bool", label: "Ping the staff roles when one opens" },
      ] },
      { label: "Replies", fields: [
        { k: "anonymous", t: "bool", label: "Reply anonymously", desc: "Members see \"Staff\" instead of the staff member's name. `,modmail areply` always does." },
        { k: "relayPlain", t: "bool", label: "Send everything staff type", desc: "Off: only `,modmail reply` sends. Lines starting // always stay in the channel." },
        { k: "greeting", t: "text", label: "Greeting", desc: "DMed when a conversation opens. Use {user} and {server}.", max: 1500, long: true, placeholder: "Thanks for getting in touch. Staff will answer here as soon as they can, so keep this DM open." },
        { k: "closing", t: "text", label: "Closing message", desc: "DMed when it closes, with the transcript link.", max: 1500, long: true, placeholder: "This conversation has been closed. Message me again any time to start a new one." },
      ] },
      { label: "Who can use it", fields: [
        { k: "minAccountAgeDays", t: "int", label: "Account age", desc: "Newer accounts can't open a conversation. 0 for anyone.", unit: "days", min: 0, max: 365 },
        { k: "minMemberDays", t: "int", label: "Time in the server", desc: "How long they need to have been a member. 0 for anyone.", unit: "days", min: 0, max: 365 },
      ] },
    ],
    extraTabs: [{ id: "snippets", label: "Saved replies", render: (id) => <ModmailSnippets guildId={id} /> }],
  }],
  greetings: [greet("welcome"), greet("goodbye"), greet("boost"), joinPing],
  // Shops with order queues (`shop …`), 2026-12-03. Items and orders are extra tabs (extras.tsx).
  shop: [{
    id: "shop", module: "shop", label: "Shop",
    groups: [
      { label: "Shop", fields: [
        { k: "title", t: "text", label: "Shop name", desc: "The heading on the posted shop.", max: 100, placeholder: "Shop" },
        { k: "description", t: "text", label: "Description", desc: "A line or two under the name.", max: 300, long: true, placeholder: "Bundles for your server. Pick one from the menu to order." },
      ] },
      { label: "Orders", fields: [
        { k: "queueChannelId", t: "channel", label: "Queue channel", desc: "Where each new order is posted as a card your staff mark noted, working on it or completed.", none: "Pick a channel" },
        { k: "staffRoleId", t: "role", label: "Staff role", desc: "Who can mark orders. Anyone with Manage Server can too.", none: "Manage Server only" },
      ] },
    ],
    extraTabs: [
      { id: "items", label: "Items", render: (id) => <ShopItems guildId={id} /> },
      { id: "orders", label: "Orders", render: (id) => <ShopOrders guildId={id} /> },
    ],
  }],
  // Roblox verification like RoWifi (`verify`, `update`, `binds …`), 2026-12-04. Binds are an extra tab (extras.tsx).
  roblox: [{
    id: "roblox", module: "roblox", label: "Roblox",
    groups: [
      { label: "Roles", fields: [
        { k: "verifiedRoleId", t: "role", label: "Verified role", desc: "Everyone who linked a Roblox account gets it.", none: "None" },
        { k: "unverifiedRoleId", t: "role", label: "Unverified role", desc: "Everyone who hasn't linked one gets it, and loses it once they do.", none: "None" },
      ] },
      { label: "Nicknames", fields: [
        { k: "nickname", t: "text", label: "Nickname format", desc: "{roblox-username}, {display-name}, {smart-name}, {roblox-id}, {discord-name}, {rank-name}, {group-name}, {prefix}. A bind's prefix goes in front in brackets unless you place {prefix} yourself.", max: 100, placeholder: "{roblox-username}" },
        { k: "autoUpdate", t: "bool", label: "Update people as they join", desc: "Linked members get their roles and nickname as soon as they join; everyone else gets the unverified role." },
        { k: "bypassRoleIds", t: "roles", label: "Bypass roles", desc: "Members with one of these are left alone by updates." },
      ] },
      { label: "Deny list and logs", fields: [
        { k: "denyAction", t: "enum", label: "What happens to people on the deny list", desc: "They always get no roles. rival can also kick or ban them when they're updated (it needs Kick or Ban Members).", options: [["none", "Nothing else"], ["kick", "Kick them"], ["ban", "Ban them"]] },
        { k: "logChannelId", t: "channel", label: "Log channel", desc: "Deny-list kicks and bans, and every update-everyone run.", none: "No logs" },
      ] },
    ],
    extraTabs: [
      { id: "binds", label: "Binds", render: (id) => <RobloxBinds guildId={id} /> },
      { id: "deny", label: "Deny list", render: (id) => <RobloxDeny guildId={id} /> },
      { id: "panel", label: "Verify panel", render: (id) => <RobloxPanel guildId={id} /> },
    ],
  }],
  // The swear jar (`swear …`), 2026-12-03.
  swearjar: [{
    id: "swearjar", module: "swearjar", label: "Swear jar",
    groups: [{ label: "Swear jar", fields: [
      { k: "swearJar", t: "bool", label: "Count swears", desc: "rival quietly counts every swear word people send. Nobody is told off; it's just a leaderboard. Turning it off keeps what was counted." },
    ] }],
    extraTabs: [{ id: "top", label: "Leaderboard", render: (id) => <SwearTop guildId={id} /> }],
  }],
};

export const hasModulePage = (tab: string) => tab in PAGES;

const empty = (f: Field): unknown => {
  if (f.t === "bool") return false;
  if (f.t === "roles" || f.t === "channels" || f.t === "words" || f.t === "trust" || f.t === "modules") return [];
  if (f.t === "thresholds") return {};
  return null;
};

export function ModulePage({ id, tab }: { id: string; tab: string }) {
  const meta = findTab(tab);
  const sections = PAGES[tab] ?? [];
  const [section, setSection] = useState(sections[0]?.id ?? "");
  useEffect(() => setSection(sections[0]?.id ?? ""), [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = sections.find((s) => s.id === section) ?? sections[0];
  if (!meta || !current) return <PageHead title="Not found" desc="That dashboard page doesn't exist." />;
  return (
    <div>
      <PageHead title={meta.label} desc={meta.desc} />
      {sections.length > 1 && <Seg className="mb-6" label={`${meta.label} sections`} value={current.id} onChange={setSection} items={sections.map((s) => ({ id: s.id, label: s.label }))} />}
      <ModuleSection key={`${tab}-${current.id}`} guildId={id} section={current} />
    </div>
  );
}

function ModuleSection({ guildId, section }: { guildId: string; section: Section }) {
  const queryClient = useQueryClient();
  const key = ["module", guildId, section.module];
  const request = useQuery({ queryKey: key, queryFn: () => botApi<{ config: Config | null }>(`guilds/${guildId}/modules/${section.module}`), retry: false });
  const guild = useBotGuild(guildId);
  const fields = useMemo(() => section.groups.flatMap((g) => g.fields), [section]);
  const hasEnabled = Boolean(section.master);
  const base = useMemo<Config>(() => {
    const c = request.data?.config;
    const out: Config = {};
    for (const f of fields) out[f.k] = c && c[f.k] !== undefined ? c[f.k] : empty(f);
    if (hasEnabled) out["enabled"] = Boolean(c?.["enabled"]);
    return out;
  }, [request.data, fields, hasEnabled]);
  const [draft, setDraft] = useState<Config>(base);
  useEffect(() => setDraft(base), [base]);
  const tabs = [...new Set(section.groups.map((g) => g.tab).filter(Boolean))] as string[];
  const allTabs = [...tabs, ...(section.extraTabs ?? []).map((t) => t.label)];
  const [tab, setTab] = useState(allTabs[0] ?? "");
  const dirty = JSON.stringify(draft) !== JSON.stringify(base);

  const save = useMutation({
    mutationFn: (patch: Config) => botApi<{ config: Config }>(`guilds/${guildId}/modules/${section.module}`, { method: "PUT", body: patch }),
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
      void queryClient.invalidateQueries({ queryKey: ["module-status", guildId] });
      toast.success("Saved. It's live in your server.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const setup = useMutation({
    mutationFn: (path: string) => botApi<{ config: Config }>(`guilds/${guildId}/${path}`, { method: "POST" }),
    onSuccess: (data) => { queryClient.setQueryData(key, data); toast.success("Done. Everything is set up."); },
    onError: (error: Error) => toast.error(error.message),
  });
  const act = useMutation({
    mutationFn: (path: string) => botApi<{ message?: string }>(`guilds/${guildId}/${path}`, { method: "POST" }),
    onSuccess: (data) => toast.success(data.message ?? "Done."),
    onError: (error: Error) => toast.error(error.message),
  });
  const patchOf = (next: Config) => Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(base[k])));
  const doSave = () => save.mutate(patchOf(draft));
  const set = (k: string, v: unknown) => setDraft((d) => ({ ...d, [k]: v }));

  if (request.isPending) return <Loading label="Loading live settings…" />;
  if (request.error) return <Problem error={request.error} onRetry={() => void request.refetch()} />;
  if (!request.data.config && section.setup) {
    return (
      <Panel>
        <Empty icon={meta(section).icon} title={section.setup.title} text={rich(section.setup.text)}>
          {section.setup.action && (
            <button type="button" className="g-btn g-btn-light" disabled={setup.isPending} onClick={() => setup.mutate(section.setup!.action!.path)}><Plus /> {setup.isPending ? "Setting up…" : section.setup.action.label}</button>
          )}
        </Empty>
      </Panel>
    );
  }

  const enabled = Boolean(draft["enabled"]);
  const shownGroups = section.groups.filter((g) => !tabs.length || g.tab === tab);
  const extra = section.extraTabs?.find((t) => t.label === tab);

  return (
    <div className="space-y-2">
      {section.master && (
        <Panel className="g-rise">
          <div className="g-row items-start">
            <div className="g-row-main">
              <div className="flex items-center gap-3">
                <span className="rd-state" data-on={base["enabled"] ? "" : undefined} />
                <span className="font-display text-[19px] font-bold tracking-[-0.02em]">{enabled ? section.master.on : section.master.off}</span>
              </div>
              <p className="g-row-desc !mt-2">{section.master.desc}</p>
              {section.master.stat && request.data.config && <div className="mt-4 text-[15px] font-light text-[#8d8d93]">{section.master.stat(request.data.config)}</div>}
            </div>
            <Toggle on={enabled} label={section.master.on} onChange={(v) => { const next = { ...draft, enabled: v }; setDraft(next); save.mutate(patchOf(next)); }} />
          </div>
        </Panel>
      )}
      {section.intro && <p className="g-text pt-2">{rich(section.intro)}</p>}
      {allTabs.length > 1 && <div className="pt-5"><Seg label="Sections" value={tab} onChange={setTab} items={allTabs.map((t) => ({ id: t, label: t }))} /></div>}
      {extra ? <div className="pt-4">{extra.render(guildId, guild.data)}</div> : shownGroups.map((group, gi) => (
        <div key={group.label}>
          <SectionLabel>{group.label}</SectionLabel>
          <Panel>
            {group.fields.map((f) => <FieldRow key={f.k} f={f} value={draft[f.k]} set={(v) => set(f.k, v)} guild={guild.data} />)}
            {gi === shownGroups.length - 1 && <SaveFoot dirty={dirty} saving={save.isPending} onDiscard={() => setDraft(base)} onSave={doSave} />}
          </Panel>
        </div>
      ))}
      {section.action && !extra && (
        <div>
          <SectionLabel>{section.action.title}</SectionLabel>
          <Panel>
            <Row title={section.action.label} desc={section.action.desc}>
              <button type="button" className="g-btn g-btn-dark g-btn-sm" disabled={act.isPending || dirty || !request.data.config} onClick={() => act.mutate(section.action!.path)}>
                {act.isPending ? section.action.busy : "Send"}
              </button>
            </Row>
          </Panel>
        </div>
      )}
      {dirty && !extra && (
        <div className="g-panel dc-savebar fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-lg items-center gap-3 !rounded-[22px] p-2 pl-5 shadow-2xl lg:left-[288px]">
          <span className="min-w-0 flex-1 text-[14.5px] text-[#c9c9cf]">Unsaved changes</span>
          <button type="button" className="g-btn g-btn-dark g-btn-sm" onClick={() => setDraft(base)}>Discard</button>
          <button type="button" className="g-btn g-btn-light g-btn-sm" disabled={save.isPending} onClick={doSave}>Save</button>
        </div>
      )}
    </div>
  );
}

const meta = (section: Section) => findTab(["welcome", "goodbye", "boost", "pingonjoin"].includes(section.module) ? "greetings" : section.module) ?? { icon: Settings2 };

function FieldRow({ f, value, set, guild }: { f: Field; value: unknown; set: (v: unknown) => void; guild?: BotGuild | undefined }) {
  const id = `f-${f.k}`;
  const desc = f.desc ? rich(f.desc) : undefined;
  switch (f.t) {
    case "bool":
      return <Row title={f.label} desc={desc}><Toggle on={Boolean(value)} onChange={set} label={f.label} /></Row>;
    case "channel":
      return <Row stack title={f.label} desc={desc} htmlFor={id}><ChannelSelect id={id} guild={guild} kind={f.kind ?? "text"} value={(value as string) ?? null} onChange={set} none={f.none} /></Row>;
    case "role":
      return <Row stack title={f.label} desc={desc} htmlFor={id}><RoleSelect id={id} guild={guild} value={(value as string) ?? null} onChange={set} none={f.none} /></Row>;
    case "roles":
    case "channels":
      return <Row stack title={f.label} desc={desc}><IdPicker guild={guild} kind={f.t} textOnly={Boolean(f.textOnly)} value={(value as string[]) ?? []} onChange={set} /></Row>;
    case "int": {
      const scale = f.scale ?? 1;
      const shown = typeof value === "number" ? Math.round(value / scale) : null;
      const title = <>{f.label}{PREMIUM_ON && f.premium && <span className="g-tag ml-2 !h-5 !px-2 !text-[11px]">Premium</span>}</>;
      const [low, high] = [f.min / scale, f.max / scale];
      // Short ranges get a slider as well as the box; a drag cannot land on one value in thousands.
      if (high - low <= 400 && Number.isInteger(low) && Number.isInteger(high)) {
        return (
          <Row stack title={title} desc={desc} htmlFor={id}>
            <SlideField id={id} value={shown} unit={f.unit} min={low} max={high} onChange={(v) => set(v === null ? null : v * scale)} />
          </Row>
        );
      }
      return (
        <Row title={title} desc={desc} htmlFor={id}>
          <NumberField id={id} value={shown} unit={f.unit} min={low} max={high} onChange={(v) => set(v === null ? null : v * scale)} />
        </Row>
      );
    }
    case "text":
      return (
        <Row stack title={f.label} desc={desc} htmlFor={id}>
          {f.long
            ? <textarea id={id} className="g-area" maxLength={f.max} value={(value as string) ?? ""} placeholder={f.placeholder} onChange={(e) => set(e.target.value)} />
            : <input id={id} className="g-input" maxLength={f.max} value={(value as string) ?? ""} placeholder={f.placeholder} onChange={(e) => set(e.target.value)} />}
        </Row>
      );
    case "enum":
      return (
        <Row stack title={f.label} desc={desc}>
          {f.options.length <= 4
            ? <Seg fill label={f.label} value={(value as string) ?? f.options[0]![0]} onChange={set} items={f.options.map(([v, l]) => ({ id: v, label: l }))} />
            : <select className="g-select" value={(value as string) ?? ""} onChange={(e) => set(e.target.value)}>{f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
        </Row>
      );
    case "hex": {
      const hex = typeof value === "string" && value ? `#${value.replace("#", "")}` : "";
      return (
        <Row title={f.label} desc={desc} htmlFor={id}>
          <div className="flex items-center gap-2">
            <input type="color" aria-label={`${f.label} picker`} value={hex || "#2b2d31"} onChange={(e) => set(e.target.value.slice(1).toUpperCase())} className="rd-colour" />
            <input id={id} className="g-input !w-[110px] font-mono uppercase" value={hex} placeholder="#2B2D31" maxLength={7} onChange={(e) => { const v = e.target.value.replace("#", ""); set(v ? v.toUpperCase() : null); }} />
          </div>
        </Row>
      );
    }
    case "words": {
      const max = f.limit ? guild?.limits?.[f.limit] : undefined;
      return <Row stack title={f.label} desc={desc}><WordsInput value={(value as string[]) ?? []} onChange={set} placeholder={f.placeholder} max={max} /></Row>;
    }
    case "thresholds": {
      const t = (value as Record<string, number>) ?? {};
      const rules = guild?.antinukeRules ?? Object.keys(ANTINUKE_LABELS);
      return (
        <Row stack title={f.label} desc={desc}>
          <div className="grid gap-2 sm:grid-cols-2">
            {rules.map((rule) => (
              <label key={rule} className="rd-limit">
                {ANTINUKE_LABELS[rule] ?? rule}
                <input className="g-input rd-limit-n" inputMode="numeric" placeholder="off" value={t[rule] ? t[rule] : ""}
                  onChange={(e) => { const n = Number(e.target.value.replace(/[^\d]/g, "")); set({ ...t, [rule]: n ? Math.min(50, n) : 0 }); }} />
              </label>
            ))}
          </div>
        </Row>
      );
    }
    case "trust":
      return <Row stack title={f.label} desc={desc}><TrustPicker guild={guild} value={(value as string[]) ?? []} onChange={set} /></Row>;
    case "modules": {
      const off = (value as string[]) ?? [];
      const names = guild?.modules ?? Object.keys(MODULE_INFO);
      return (
        <div>
          {names.map((name) => (
            <Row key={name} title={name === "LastFM" ? "Last.fm" : name} desc={MODULE_INFO[name]}>
              <Toggle on={!off.includes(name)} label={name} onChange={(on) => set(on ? off.filter((x) => x !== name) : [...off, name])} />
            </Row>
          ))}
        </div>
      );
    }
  }
}

/** Antinuke's trusted list holds role ids and member ids side by side. */
function TrustPicker({ guild, value, onChange }: { guild?: BotGuild | undefined; value: string[]; onChange: (v: string[]) => void }) {
  const roles = value.filter((v) => guild?.roles.some((r) => r.id === v));
  const people = value.filter((v) => !roles.includes(v));
  const [text, setText] = useState("");
  const addPerson = () => {
    const id = text.trim();
    if (/^\d{17,20}$/.test(id) && !value.includes(id)) onChange([...value, id]);
    else if (id) toast.error("That isn't a Discord user ID.");
    setText("");
  };
  return (
    <div className="space-y-3">
      <IdPicker guild={guild} kind="roles" value={roles} onChange={(next) => onChange([...next, ...people])} />
      {people.length > 0 && (
        <div className="g-chips">
          {people.map((id) => <span key={id} className="g-chip font-mono text-[12.5px]">{id}<button type="button" aria-label={`Remove ${id}`} onClick={() => onChange(value.filter((v) => v !== id))}>×</button></span>)}
        </div>
      )}
      <div className="flex gap-2">
        <input className="g-input" inputMode="numeric" placeholder="Add a member by user ID" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addPerson(); } }} />
        <button type="button" className="g-btn g-btn-dark !h-[42px] !w-[46px] !px-0" aria-label="Add member" onClick={addPerson}><Plus /></button>
      </div>
    </div>
  );
}

/** ModMail's saved replies (`,modmail snippet <name>` sends one): { name: text }, kept with the rest of its settings. */
function ModmailSnippets({ guildId }: { guildId: string }) {
  const queryClient = useQueryClient();
  const key = ["module", guildId, "modmail"];
  const request = useQuery({ queryKey: key, queryFn: () => botApi<{ config: Config | null }>(`guilds/${guildId}/modules/modmail`), retry: false });
  const saved = (request.data?.config?.["snippets"] as Record<string, string> | null) ?? {};
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const save = useMutation({
    mutationFn: (snippets: Record<string, string>) => botApi<{ config: Config }>(`guilds/${guildId}/modules/modmail`, { method: "PUT", body: { snippets } }),
    onSuccess: (data) => { queryClient.setQueryData(key, data); setName(""); setText(""); toast.success("Saved."); },
    onError: (error: Error) => toast.error(error.message),
  });
  if (request.isPending) return <Loading />;
  if (request.error) return <Problem error={request.error} onRetry={() => void request.refetch()} />;
  const clean = name.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 32);
  const entries = Object.entries(saved);
  return (
    <div className="space-y-2">
      <Panel>
        {entries.length ? entries.map(([n, t]) => (
          <div key={n} className="g-list-item">
            <div className="min-w-0 flex-1"><div className="g-mono text-[14px]">{n}</div><div className="mt-1 line-clamp-2 text-[14px] font-light text-[#8d8d93]">{t}</div></div>
            <button type="button" className="g-btn g-btn-dark g-btn-sm" disabled={save.isPending} onClick={() => { const { [n]: _gone, ...rest } = saved; save.mutate(rest); }}>Delete</button>
          </div>
        )) : <Empty icon={Settings2} title="No saved replies" text="Save the answers your staff give every day, then send one in a ModMail channel with ,modmail snippet <name>." />}
      </Panel>
      <SectionLabel>Add a saved reply</SectionLabel>
      <Panel>
        <Row stack title="Name" desc="One word. Staff type it after ,modmail snippet." htmlFor="mm-sn-name"><input id="mm-sn-name" className="g-input" maxLength={32} value={name} placeholder="thanks" onChange={(e) => setName(e.target.value)} /></Row>
        <Row stack title="Text" htmlFor="mm-sn-text"><textarea id="mm-sn-text" className="g-area" maxLength={2000} value={text} placeholder="Thanks for waiting! We've sorted this out." onChange={(e) => setText(e.target.value)} /></Row>
        <div className="g-foot"><span className="g-foot-note">{entries.length}/50 saved</span><button type="button" className="g-btn g-btn-light" disabled={!clean || !text.trim() || save.isPending || entries.length >= 50} onClick={() => save.mutate({ ...saved, [clean]: text.trim() })}><Plus /> Save</button></div>
      </Panel>
    </div>
  );
}
