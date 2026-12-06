import { PREMIUM_ON } from "@/lib/premium-switch";
import {
  Award, BarChart3, Braces, Crown, DoorOpen, Filter, FolderOpen, Gauge, Gavel, Gift, Hand, Hash, Headphones,
  Gamepad2, KeyRound, LayoutDashboard, Mail, MailOpen, MessageSquareText, Music2, Pin, Rss, ScrollText, ShieldHalf, Siren,
  SlidersHorizontal, Smile, Sparkles, ShieldCheck, ShoppingBag, Angry, Star, Terminal, Ticket, Trophy, Users, UserX, WandSparkles, type LucideIcon,
} from "lucide-react";

export type NavItem = { id: string; label: string; icon: LucideIcon; desc: string; badge?: "NEW" | "PLUS" | "BETA"; solid?: boolean };
export type NavGroup = { group: string; items: NavItem[] };

/** greed's sidebar groups, holding only pages rival's API (or the bot itself) can really serve. */
export const GUILD_NAV: NavGroup[] = [
  { group: "Server", items: [
    { id: "overview", label: "Overview", icon: LayoutDashboard, desc: "How your server has been doing.", solid: true },
    { id: "assistant", label: "Assistant", icon: Sparkles, desc: "Say what you want and rival sets it up in this server.", solid: true },
    { id: "analytics", label: "Analytics", icon: BarChart3, desc: "Messages, voice, joins and commands, recorded daily." },
    { id: "general", label: "General", icon: SlidersHorizontal, desc: "Prefix, colour, footer, timestamps and which modules are on." },
    { id: "members", label: "Members", icon: Users, desc: "Who joined, who left, and who brought them in.", solid: true },
    { id: "commands", label: "Commands", icon: Terminal, desc: "Turn single commands off, or keep them to certain channels and roles." },
    { id: "access", label: "Dashboard access", icon: ShieldCheck, desc: "Let staff roles use this dashboard without Manage Server.", badge: "NEW" },
    ...(PREMIUM_ON ? [{ id: "premium", label: "Premium", icon: Crown, desc: "Higher limits and extras for this server.", solid: true }] : []),
  ] },
  { group: "Moderation", items: [
    { id: "moderation", label: "Moderation", icon: Gavel, desc: "Jail, mute and how punishments are handled." },
    { id: "cases", label: "Mod cases", icon: FolderOpen, desc: "Every warning, timeout, kick and ban, numbered." },
    { id: "logging", label: "Logging", icon: ScrollText, desc: "Choose where every kind of server event is logged." },
    { id: "tickets", label: "Tickets", icon: Ticket, desc: "Support panels, open tickets and their numbers." },
    { id: "modmail", label: "ModMail", icon: Mail, desc: "Members DM rival to reach your staff: a private channel opens and replies go back by DM.", badge: "NEW" },
    { id: "hardbans", label: "Hardbans", icon: UserX, desc: "Bans that come back if someone unbans them." },
    { id: "fakeperms", label: "Fake permissions", icon: KeyRound, desc: "Let roles use rival's moderation without Discord permissions." },
  ] },
  { group: "Security", items: [
    { id: "antinuke", label: "Antinuke", icon: ShieldHalf, desc: "Stop anyone deleting channels, roles or members in bulk.", solid: true },
    { id: "automod", label: "Auto moderation", icon: Filter, desc: "Catch spam, invites, links, caps and blocked words." },
    { id: "honeypot", label: "Honeypot", icon: Siren, desc: "A trap channel that catches spam bots the moment they post." },
    { id: "verification", label: "Join gate", icon: DoorOpen, desc: "Make new members press a button before they can talk." },
    { id: "roblox", label: "Roblox", icon: Gamepad2, desc: "Roblox verification: roles and nicknames from Roblox groups and ranks.", badge: "NEW" },
  ] },
  { group: "Community", items: [
    { id: "greetings", label: "New members", icon: Hand, desc: "Welcome people, say goodbye, thank boosters, hand out first roles and ping newcomers." },
    { id: "leveling", label: "Leveling", icon: Award, desc: "XP for chatting, level-up messages and reward roles." },
    { id: "inviterewards", label: "Invite rewards", icon: MailOpen, desc: "Give roles to members who bring friends." },
    { id: "leaderboards", label: "Leaderboards", icon: Trophy, desc: "Top chatters, richest members and best counters.", solid: true },
    { id: "starboard", label: "Starboard", icon: Star, desc: "Repost the messages people star the most.", solid: true },
    { id: "counting", label: "Counting", icon: Hash, desc: "A channel that counts up together." },
    { id: "reactionroles", label: "Reaction roles", icon: Smile, desc: "Roles people pick themselves with a reaction." },
    { id: "sticky", label: "Sticky messages", icon: Pin, desc: "Keep a message at the bottom of a channel." },
    { id: "autoresponders", label: "Autoresponders", icon: MessageSquareText, desc: "Automatic replies when someone says a trigger." },
    { id: "giveaways", label: "Giveaways", icon: Gift, desc: "Running and finished giveaways." },
    { id: "feeds", label: "Social feeds", icon: Rss, desc: "Post new uploads from YouTube, TikTok, Twitch and more." },
    { id: "counters", label: "Stat counters", icon: Gauge, desc: "Channels whose names show live member counts." },
    { id: "shop", label: "Shop", icon: ShoppingBag, desc: "Sell bundles with an order queue your staff work through.", badge: "NEW" },
    { id: "swearjar", label: "Swear jar", icon: Angry, desc: "Count every swear and rank who swears most.", badge: "NEW" },
  ] },
  { group: "Voice", items: [
    { id: "voicemaster", label: "VoiceMaster", icon: Headphones, desc: "Join-to-create voice channels people can run themselves.", solid: true },
    { id: "music", label: "Music", icon: Music2, desc: "A 24/7 music channel and the player.", solid: true },
  ] },
  { group: "Customization", items: [
    { id: "botprofile", label: "Bot profile", icon: WandSparkles, desc: "rival's name, picture, banner, bio and name colour in this server." },
    { id: "embeds", label: "Embed builder", icon: Braces, desc: "Design messages with embeds and buttons." },
  ] },
];

export const ALL_TABS = GUILD_NAV.flatMap((group) => group.items);
export const ASSISTANT_TAB = ALL_TABS.find((tab) => tab.id === "assistant")!;
/** Old links (from before the rebuild) still land on the right page. */
const OLD: Record<string, string> = { customization: "botprofile", webhooks: "botprofile", leaderboard: "leaderboards", audit: "logging", safety: "antinuke", voicexp: "analytics", permissions: "fakeperms", suggestions: "feeds" };
export const findTab = (id: string) => ALL_TABS.find((tab) => tab.id === (OLD[id] ?? id));
export const groupOf = (id: string) => GUILD_NAV.find((group) => group.items.some((item) => item.id === id))?.group;
