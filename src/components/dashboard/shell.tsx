import { PREMIUM_ON } from "@/lib/premium-switch";
// The dashboard frame, laid out like a Discord server. Left to right:
//
//   the server rail        your servers that have rival
//   the channel list       every dashboard tab is a channel, under collapsible categories, under the
//                          server's banner when it is boosted and has one; your profile floats over it
//   the page               a channel header (name, topic, member list, search), then the settings page
//   the member list        on a server, that server's members (members-pane.tsx); elsewhere the rival team
//
// On a wide screen all four sit side by side. On a phone they are three panels in a row (channels,
// page, members) and you swipe between them the way Discord's app does; the menu and member buttons in
// the header do the same thing. Every Discord-looking control does a real job: the search is a
// "jump to a setting" box (Ctrl K), the bar under the header announces the newest update, the invite
// button adds rival to another server. Wide screens get Discord's title bar across the top (the server's
// name, then what's new, help and support). Phones are laid out the way Discord's app is: the banner, the
// server's name and counts, Search and the invite button, the Boost Goal pill, the guide and browse rows,
// the channels, and your profile floating over the bottom (picture, name, status, and a bell for what's
// new). The colours come from Appearance (appearance.tsx). Styles are under "dc-" in styles.css.
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft, Bell, Bot, Menu as MenuIcon, BookOpen, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Code, Crown, ExternalLink, Gavel, Hash, House, Inbox, LayoutList, LogOut, Megaphone,
  PanelLeft, Palette, Plus, Search, Server, Settings, ShieldCheck, Signpost, UserPlus, Users, Volume2, X, type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DiscordIcon } from "@/components/icons";
import { OverlayPortal } from "@/components/overlay-portal";
import { TabIcon } from "@/components/site-shell";
import { SWIPE_EDGE, swipeBlocked } from "@/components/swipe-nav";
import { badgeUrl, userBadges, type Badge } from "@/lib/badges";
import { LATEST } from "@/lib/changelog";
import { teamQuery } from "@/lib/queries";
import { INVITE_URL, SUPPORT_URL, guildBanner, guildIcon, defaultAvatar } from "@/lib/site";
import { STAFF, STAFF_ROLES, type StaffRole } from "@/lib/team";
import type { TeamProfile } from "@/lib/team.functions";
import { cn } from "@/lib/utils";
import { AppearanceDialog, appearance, lookAttrs, useShownLook } from "./appearance";
import { STATUS_LABEL, ServerMembers, useOwnPresence } from "./members-pane";
import { ALL_TABS, GUILD_NAV, findTab, groupOf, type NavItem } from "./nav";
import { score } from "./pages";
import { RealChannels, type RealChannel } from "./server-view";
import { BoostGem, BoostPanel, ServerSheet, boostGoal } from "./server-extras";

export type DashUser = { id: string; username: string; global_name: string | null; avatar: string | null; flags?: number | undefined; nitro?: boolean | undefined; tag?: { text: string; badge: string | null; guild: string } | null | undefined };
export type DashGuild = {
  id: string; name: string; icon: string | null; banner?: string | null; online?: number | null; members?: number | null;
  /** Boost level (0 to 3), how many boosts, and since when the person looking has boosted this server. */
  boostTier?: number | null; boosts?: number | null; boostingSince?: string | null;
};

export function userAvatar(user: DashUser) {
  return user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=96` : defaultAvatar(user.id);
}

/** 1,204 stays as it is; 32,585 becomes 32.6k, so the line under the server name fits. */
const compact = (n: number) => (n >= 10_000 ? `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1)}k` : n.toLocaleString());
const initials = (name: string) => name.replace(/[^\p{L}\p{N} ]/gu, "").split(" ").filter(Boolean).map((word) => word[0]).join("").slice(0, 2) || name.slice(0, 2) || "?";

/** A server's icon, or greed's grey tile with its initials. `className` sets the size. */
export function GuildIcon({ g, className, size = 128 }: { g: DashGuild; className: string; size?: number }) {
  const icon = g.icon?.startsWith("http") ? g.icon : guildIcon(g.id, g.icon, size);
  return icon ? <img src={icon} alt="" className={className} /> : <span aria-hidden className={className}>{initials(g.name)}</span>;
}
/** Kept for older imports. */
export const GuildBadge = ({ g, className }: { g: DashGuild; className?: string }) => <GuildIcon g={g} className={cn("g-side-server-icon", className)} />;

type ChanKind = "text" | "voice" | "news";
/** What kind of Discord channel a tab reads as: the Voice pages are voice channels, the feeds page an announcement channel. */
export const chanKind = (id: string): ChanKind => (id === "voicemaster" || id === "music" ? "voice" : id === "feeds" ? "news" : "text");
/** Text channels are named the way Discord names them ("Mod cases" is #mod-cases); voice channels keep their name. */
export const chanName = (item: { id: string; label: string }) => (chanKind(item.id) === "voice" ? item.label : item.label.toLowerCase().replace(/\s+/g, "-"));
function ChanGlyph({ id }: { id: string }) {
  const kind = chanKind(id);
  return kind === "voice" ? <Volume2 /> : kind === "news" ? <Megaphone /> : <Hash />;
}

/** Boosts each level needs, the same as Discord's: level 1 at 2, level 2 at 7, level 3 at 14. */
const BOOST_GOALS = [2, 7, 14];
/** Discord's boost bar at the top of a boosted server's channel list: the level, the count, and the way to the next one. */
function BoostBar({ tier, boosts, onOpen }: { tier: number; boosts: number; onOpen?: (() => void) | undefined }) {
  const goal = BOOST_GOALS[tier];
  const filled = goal ? Math.min(1, boosts / goal) : 1;
  return (
    <div className="dc-boost" role={onOpen ? "button" : undefined} tabIndex={onOpen ? 0 : undefined} onClick={onOpen} onKeyDown={(e) => { if (onOpen && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onOpen(); } }} title={goal ? `${boosts} of the ${goal} boosts level ${tier + 1} needs` : "The highest boost level"}>
      <span className="dc-boost-top"><BoostGem /><b>{tier > 0 ? `Level ${tier}` : "No level yet"}</b><span>{boosts.toLocaleString()} {boosts === 1 ? "Boost" : "Boosts"}</span></span>
      <span className="dc-boost-bar" aria-hidden><i style={{ width: `${Math.round(filled * 100)}%` }} /></span>
    </div>
  );
}

/** Discord's "Boost Goal" pill on the phone's channel list: how far the server is toward its next boost level, filled that far.
 *  Past the top level it only counts. Tapping it says the same in words. */
function BoostGoal({ tier, boosts, onOpen }: { tier: number; boosts: number; onOpen?: (() => void) | undefined }) {
  void tier;
  const goal = boostGoal(boosts);
  const filled = Math.max(0.12, Math.min(1, boosts / goal));
  return (
    <div className="dc-goal-wrap">
      <button type="button" className="dc-goal dz-goal" onClick={onOpen} aria-label={`Boost Goal: ${boosts} of ${goal} Boosts`}>
        <span className="dz-goal-track">
          <i className="dz-goal-fill" style={{ width: `${Math.round(filled * 100)}%` }} />
          <b>Boost Goal</b>
          <span>{boosts.toLocaleString()}/{goal} Boosts</span>
        </span>
        <ChevronRight />
      </button>
    </div>
  );
}

/** The first two badges, then how many more there are ("+4"). Hovering it names them all. */
function BadgeTray({ badges }: { badges: Badge[] }) {
  if (!badges.length) return null;
  const more = badges.length - 2;
  return (
    <span className="dc-badges" title={badges.map((badge) => badge.label).join(", ")}>
      {badges.slice(0, 2).map((badge) => <img key={badge.key} src={badgeUrl(badge.key)} alt={badge.label} />)}
      {more > 0 && <span className="dc-badges-more" aria-label={`and ${more} more`}>+{more}</span>}
    </span>
  );
}

/** The server tag someone wears beside their name, as Discord draws it: its badge, then its letters, in a small grey pill. */
export function TagPill({ tag }: { tag: { text: string; badge: string | null; guild: string } }) {
  return (
    <span className="dz-tag" title={`Server tag ${tag.text}`}>
      {tag.badge && <img src={`https://cdn.discordapp.com/guild-tag-badges/${tag.guild}/${tag.badge}.png?size=32`} alt="" />}
      <b>{tag.text}</b>
    </span>
  );
}

/** Closes a small menu when you click anywhere else or press Escape. */
function useMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("mousedown", away);
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("mousedown", away); window.removeEventListener("keydown", escape); };
  }, [open]);
  return { open, setOpen, ref };
}

/** The far-left rail: rival (all servers), then each server you run that has rival, like Discord's server list. */
function ServerRail({ guild, guilds, tab, onPick }: { guild: DashGuild; guilds: DashGuild[]; tab: string; onPick?: (() => void) | undefined }) {
  const list = guilds.some((item) => item.id === guild.id) ? guilds : [guild, ...guilds];
  return (
    <nav className="dc-rail no-scrollbar" aria-label="Your servers">
      <Link to="/dashboard" onClick={onPick} className="dc-rail-item dc-rail-home" title="All servers" aria-label="All servers"><House aria-hidden /></Link>
      <span className="dc-rail-sep" aria-hidden />
      {list.map((item) => (
        <Link key={item.id} to="/dashboard/$guildId/$tab" params={{ guildId: item.id, tab }} onClick={onPick} className="dc-rail-item"
          data-active={item.id === guild.id || undefined} aria-current={item.id === guild.id ? "page" : undefined} title={item.name} aria-label={item.name}>
          <GuildIcon g={item} size={96} className="dc-rail-icon" />
        </Link>
      ))}
      <Link to="/dashboard" onClick={onPick} className="dc-rail-item dc-rail-add" title="Add rival to another server" aria-label="Add rival to another server"><Plus /></Link>
    </nav>
  );
}

/** Your profile, floating over the bottom of the server rail and the channel list the way Discord's does: picture, name, your first two badges,
 *  and under the name your status in this server once the member list has it (your @name until then). Pressing it opens a menu with the rest
 *  of the badges, Appearance and the ways out. Wide screens add Appearance and menu buttons; phones get Discord's bell, which opens what's new. */
function UserPanel({ user, guildId, badges, onPick }: { user: DashUser; guildId: string; badges: Badge[]; onPick?: (() => void) | undefined }) {
  const menu = useMenu();
  const me = useOwnPresence(guildId, user.id);
  const name = user.global_name ?? user.username;
  const look = () => { menu.setOpen(false); appearance.open(); };
  const dot = me && <i className="dc-dot" data-s={me.status} data-mobile={me.mobile || undefined} role="img" aria-label={STATUS_LABEL[me.status]} />;
  return (
    <div ref={menu.ref} className="dc-user">
      {menu.open && (
        <div className="dc-menu dc-menu-up" role="menu">
          <div className="dc-prof">
            <span className="dc-user-av"><img src={userAvatar(user)} alt="" />{dot}</span>
            <span className="min-w-0 flex-1">
              <span className="dc-user-name">{name}</span>
              <span className="dc-user-tag">@{user.username}</span>
            </span>
          </div>
          {badges.length > 0 && (
            <div className="dc-prof-badges" aria-label="Your badges">
              {badges.map((badge) => <img key={badge.key} src={badgeUrl(badge.key)} alt={badge.label} title={badge.label} />)}
            </div>
          )}
          <span className="dc-menu-sep" aria-hidden />
          <button type="button" className="dc-menu-item" onClick={look}><Palette /> Appearance</button>
          <Link to="/dashboard" onClick={onPick} className="dc-menu-item"><Server /> Your servers</Link>
          <Link to="/docs" className="dc-menu-item"><BookOpen /> Documentation</Link>
          <a href={SUPPORT_URL} className="dc-menu-item"><DiscordIcon className="size-[17px]" /> Support server</a>
          <form method="post" action="/api/public/auth/logout"><button type="submit" className="dc-menu-item dc-menu-bad"><LogOut /> Log out</button></form>
        </div>
      )}
      <button type="button" className="dc-user-me" aria-label={`${name}, account menu`} aria-expanded={menu.open} onClick={() => menu.setOpen(!menu.open)}>
        <span className="dc-user-av"><img src={userAvatar(user)} alt="" />{dot}</span>
        <span className="dc-user-text">
          <span className="dc-user-top"><span className="dc-user-name">{name}</span>{user.tag ? <TagPill tag={user.tag} /> : <BadgeTray badges={badges} />}<ChevronDown className={cn("dc-user-chev", menu.open && "rotate-180")} /></span>
          <span className="dc-user-tag">{me ? me.activity?.text || STATUS_LABEL[me.status] : `@${user.username}`}</span>
        </span>
      </button>
      <button type="button" className="dc-user-btn" aria-label="Appearance" title="Appearance" onClick={look}><Palette /></button>
      <button type="button" className="dc-user-btn" aria-label="Account menu" title="Account" aria-expanded={menu.open} onClick={() => menu.setOpen(!menu.open)}><Settings /></button>
      <Link to="/changelog" className="dc-user-bell" aria-label="What's new in rival" title="What's new in rival"><Bell /></Link>
    </div>
  );
}

/** With `channels` (the "My server" view) the list is the server's own channels; without, every settings page as a channel. */
export function GuildSidebar({ user, guild, tab, guilds, onPick, onFind, channels, channelId, onChannel, onSettings }: {
  user: DashUser; guild: DashGuild; tab: string; guilds: DashGuild[]; onPick?: () => void; onFind?: () => void;
  channels?: RealChannel[] | undefined; channelId?: string | null | undefined; onChannel?: ((id: string) => void) | undefined;
  /** Opens Server Settings (server-settings.tsx), from the server menu and its row, as Discord's server name does. */
  onSettings?: (() => void) | undefined;
}) {
  const activeGroup = GUILD_NAV.find((group) => group.items.some((item) => item.id === tab))?.group;
  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [scrolled, setScrolled] = useState(false);
  const [brokenBanner, setBrokenBanner] = useState<string | null>(null);
  const [boostsOpen, setBoostsOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const server = useMenu();
  const hero = useMenu();
  const search = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const bannerBox = useRef<HTMLDivElement>(null);
  const q = query.trim().toLowerCase();
  const matches = (item: NavItem, group: string) => !q || `${item.label} ${chanName(item)} ${item.desc} ${group}`.toLowerCase().includes(q);
  const boosts = guild.boosts ?? 0;
  const tier = guild.boostTier ?? 0;
  const boosted = boosts > 0 || tier > 0;
  // The banner shows only on a boosted server that has one, the same as in Discord.
  const bannerUrl = boosted ? guildBanner(guild.id, guild.banner) : null;
  const banner = bannerUrl && bannerUrl !== brokenBanner ? bannerUrl : null;
  const badges = useMemo(() => userBadges(user, guild.boostingSince), [user.id, user.flags, user.nitro, guild.boostingSince]);
  const counts = guild.members != null && (
    <p className="dc-counts">
      {guild.online != null && <><i data-on aria-hidden />{compact(guild.online)} Online</>}
      <i aria-hidden />{compact(guild.members)} Members
    </p>
  );

  useEffect(() => {
    if (activeGroup) setClosed((current) => ({ ...current, [activeGroup]: false }));
  }, [activeGroup]);
  const serverMenu = (
    <div className="dc-menu" role="menu">
      {onSettings && <button type="button" className="dc-menu-item" onClick={() => { server.setOpen(false); hero.setOpen(false); onSettings(); }}><Settings /> Server Settings</button>}
      <Link to="/dashboard" onClick={onPick} className="dc-menu-item"><Server /> All servers</Link>
      <Link to="/docs" className="dc-menu-item"><BookOpen /> Documentation</Link>
      <a href={SUPPORT_URL} className="dc-menu-item"><DiscordIcon className="size-[17px]" /> Support server</a>
    </div>
  );
  // Opening the dashboard on a channel far down the list: bring it into view, once.
  useEffect(() => {
    const box = scroller.current;
    const current = box?.querySelector<HTMLElement>(".dc-ch[data-active]");
    if (!box || !current) return;
    const top = current.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top > box.clientHeight - 120) box.scrollTop += top - box.clientHeight / 2;
  }, []);
  // Over the banner the server name sits on the picture; once the banner has scrolled away it gets its bar back.
  const onScroll = () => {
    const box = scroller.current;
    if (box) setScrolled(box.scrollTop > Math.max(8, (bannerBox.current?.offsetHeight ?? 0) - 72));
  };

  return (
    <div className="dc-side">
      {boostsOpen && <BoostPanel guildId={guild.id} name={guild.name} tier={tier} boosts={boosts} onClose={() => setBoostsOpen(false)} />}
      {sheetOpen && (
        <ServerSheet guild={guild} iconUrl={guild.icon?.startsWith("http") ? guild.icon : guildIcon(guild.id, guild.icon, 256)} bannerUrl={banner}
          onClose={() => setSheetOpen(false)} onBoosts={boosted ? () => setBoostsOpen(true) : undefined} onSettings={onSettings} onBrowse={onFind}
          links={<><Link to="/dashboard" onClick={onPick} className="dz-menu-row"><Server /> All servers</Link><Link to="/docs" className="dz-menu-row"><BookOpen /> Documentation</Link><a href={SUPPORT_URL} className="dz-menu-row"><DiscordIcon className="size-[18px]" /> Support server</a></>} />
      )}
      <ServerRail guild={guild} guilds={guilds} tab={tab} onPick={onPick} />
      <div className="dc-chan" data-banner={banner ? "" : undefined} data-scrolled={scrolled || undefined}>
        <div ref={server.ref} className="dc-server-wrap">
          <button type="button" className="dc-server" aria-expanded={server.open} onClick={() => server.setOpen(!server.open)}>
            {boosted && <span role="img" aria-label={tier > 0 ? `Boost level ${tier}` : "Boosted"} className="contents"><BoostGem className="dc-server-gem" /></span>}
            <span className="dc-server-name">{guild.name}</span>
            <ChevronDown className={cn("dc-server-chev", server.open && "rotate-180")} />
          </button>
          {server.open && serverMenu}
        </div>

        <div ref={scroller} className="dc-scroll no-scrollbar" onScroll={onScroll}>
          {banner ? (
            <div ref={bannerBox} className="dc-banner">
              <img src={banner} alt="" onError={() => setBrokenBanner(banner)} />
              {counts}
            </div>
          ) : counts}

          {/* Phones: the top of the list the way Discord's app has it. The name (it opens the server menu) and the counts,
              Search and the invite button, the Boost Goal pill, then two rows where Discord has Server Guide and
              Channels & Roles: the guide to rival, and every setting in one list. */}
          <div className="dc-hero">
            <div ref={hero.ref} className="relative">
              <button type="button" className="dc-hero-name" aria-expanded={hero.open || sheetOpen} onClick={() => (channels ? setSheetOpen(true) : hero.setOpen(!hero.open))}>
                <span className="truncate">{guild.name}</span>
                {boosted && <span role="img" aria-label={tier > 0 ? `Boost level ${tier}` : "Boosted"} className="contents"><BoostGem className="dc-hero-gem" /></span>}
                <ChevronRight className={cn("dc-hero-chev", hero.open && "rotate-90")} />
              </button>
              {hero.open && serverMenu}
            </div>
            {guild.members != null && (
              <p className="dc-hero-counts">{guild.members.toLocaleString()} Members{guild.online != null && <><i aria-hidden />{guild.online.toLocaleString()} Online</>}</p>
            )}
            <div className="dc-hero-actions">
              <button type="button" className="dc-hero-search" onClick={onFind}><Search /> Search</button>
              <a href={INVITE_URL} className="dc-hero-btn" aria-label="Add rival to another server" title="Add rival to another server"><UserPlus /></a>
            </div>
            {boosted && <BoostGoal tier={tier} boosts={boosts} onOpen={channels ? () => setBoostsOpen(true) : undefined} />}
            <div className="dc-hero-rows">
              {/* My server keeps Discord's few rows: boosts, Server Settings and rival's own settings. The guide and the settings
                  finder are in the server sheet (tap the name) and behind Search. */}
              {channels && <button type="button" className="dc-hero-row" onClick={() => setBoostsOpen(true)}><BoostGem on={false} /><span>Server Boosts</span></button>}
              {!channels && <Link to="/docs" className="dc-hero-row"><Signpost /><span>rival Guide</span></Link>}
              {!channels && <button type="button" className="dc-hero-row" onClick={onFind}><LayoutList /><span>Browse Settings</span></button>}
              {onSettings && <button type="button" className="dc-hero-row" onClick={onSettings}><Settings /><span>Server Settings</span></button>}
              {channels && <Link to="/dashboard/$guildId/$tab" params={{ guildId: guild.id, tab: "overview" }} onClick={onPick} className="dc-hero-row"><LayoutList /><span>rival settings</span></Link>}
            </div>
          </div>

          <div className="dc-search-wrap">
            <label className="dc-search">
              <Search />
              <input ref={search} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter channels" aria-label="Filter the settings list" />
              {query && <button type="button" aria-label="Clear the filter" onClick={() => setQuery("")}><X /></button>}
            </label>
          </div>

          {boosted && !q && <BoostBar tier={tier} boosts={boosts} onOpen={channels ? () => setBoostsOpen(true) : undefined} />}
          {!channels && !q && onFind && (
            <button type="button" className="dc-ch dc-browse" onClick={onFind}>
              <Search /><span className="dc-ch-name">Browse settings</span><kbd>Ctrl K</kbd>
            </button>
          )}

          <nav className="dc-channels" aria-label={channels ? "Channels" : "Server settings"}>
            {channels && <RealChannels guildId={guild.id} channels={channels} value={channelId} onPick={onChannel} q={q} />}
            {!channels && GUILD_NAV.map((group) => {
              const items = group.items.filter((item) => matches(item, group.group));
              if (!items.length) return null;
              const isClosed = Boolean(closed[group.group]) && !q;
              return (
                <div key={group.group}>
                  <button type="button" className="dc-cat" aria-expanded={!isClosed} onClick={() => setClosed((current) => ({ ...current, [group.group]: !current[group.group] }))}>
                    {group.group}<ChevronDown />
                  </button>
                  {/* A closed category still shows the channel you are in, the way Discord does. */}
                  {items.filter((item) => !isClosed || item.id === tab).map((item) => (
                    <Link key={item.id} to="/dashboard/$guildId/$tab" params={{ guildId: guild.id, tab: item.id }} onClick={onPick} className="dc-ch"
                      data-active={item.id === tab || undefined} aria-current={item.id === tab ? "page" : undefined} title={`${item.label}: ${item.desc}`}>
                      <ChanGlyph id={item.id} /><span className="dc-ch-name">{chanName(item)}</span>
                      {item.badge && <span className="dc-ch-badge">{item.badge}</span>}
                    </Link>
                  ))}
                </div>
              );
            })}
            {!channels && q && !GUILD_NAV.some((group) => group.items.some((item) => matches(item, group.group))) && (
              <p className="px-3 py-8 text-center text-[14px] font-light text-[#8d8d93]">No settings match “{query}”.</p>
            )}
          </nav>
        </div>
      </div>
      <UserPanel user={user} guildId={guild.id} badges={badges} onPick={onPick} />
    </div>
  );
}

/* ------------------------------------------------------------------------------------ the member list */

const ROLE_ICON: Record<StaffRole, LucideIcon> = { owner: Crown, developer: Code, admin: ShieldCheck, mod: Gavel };
const roleLabel = (role: StaffRole) => STAFF_ROLES.find((entry) => entry.role === role)?.label ?? role;
/** What the list shows before the live profiles arrive (and if they never do): the names and pictures kept with the site. */
const STAFF_FALLBACK: TeamProfile[] = STAFF.map((member, index) => ({
  key: member.id ?? `${member.role}-${index}`, id: member.id ?? null, name: member.name, username: member.username ?? null, role: member.role,
  avatar: member.img ?? null, banner: null, accent: null, href: member.href ?? null,
}));

function MemberAvatar({ person, className }: { person: { name: string; avatar: string | null }; className: string }) {
  const [broken, setBroken] = useState(false);
  return person.avatar && !broken
    ? <img src={person.avatar} alt="" className={className} onError={() => setBroken(true)} />
    : <span aria-hidden className={className}>{initials(person.name)}</span>;
}

/** Discord's profile pop-out for one of the team: banner, picture, names, their role, and the ways to reach them. */
function ProfileCard({ person, onClose }: { person: TeamProfile; onClose: () => void }) {
  const Icon = ROLE_ICON[person.role];
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (event: MouseEvent) => { if (!box.current?.contains(event.target as Node) && !(event.target as Element).closest?.(".dc-member")) onClose(); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("mousedown", away);
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("mousedown", away); window.removeEventListener("keydown", escape); };
  }, [onClose]);
  return (
    <div ref={box} className="dc-card" role="dialog" aria-label={`${person.name}'s profile`}>
      <div className="dc-card-banner" style={person.banner ? { backgroundImage: `url(${person.banner})` } : person.accent ? { background: person.accent } : undefined} />
      <button type="button" className="dc-card-x" aria-label="Close the profile" onClick={onClose}><X /></button>
      <MemberAvatar person={person} className="dc-card-av" />
      <div className="dc-card-body">
        <p className="dc-card-name">{person.name}</p>
        {person.username && <p className="dc-card-user">@{person.username}</p>}
        <p className="dc-card-role"><Icon />{roleLabel(person.role)}<span>rival team</span></p>
        {(person.id || person.href) && (
          <div className="dc-card-links">
            {person.id && <a href={`https://discord.com/users/${person.id}`} target="_blank" rel="noreferrer" className="g-btn g-btn-light"><DiscordIcon className="size-4" /> Profile</a>}
            {person.href && <a href={person.href} target="_blank" rel="noreferrer" className="g-btn g-btn-dark"><ExternalLink /> Website</a>}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The member list: the rival team, grouped the way Discord groups a server's members by role. It is
 * the same on every server, because it is the people behind rival, not the server's own members
 * (those are on the Members page). Profiles are read on the server (src/lib/team.functions.ts).
 */
export function TeamList({ onBack }: { onBack?: () => void }) {
  const { data } = useQuery(teamQuery);
  const [picked, setPicked] = useState<string | null>(null);
  const people = data?.length ? data : STAFF_FALLBACK;
  const groups = STAFF_ROLES.map((entry) => ({ ...entry, people: people.filter((person) => person.role === entry.role) })).filter((group) => group.people.length);
  const open = people.find((person) => person.key === picked);
  return (
    <div className="dc-team">
      <div className="dc-team-scroll no-scrollbar">
        <div className="dc-team-top">
          {onBack && <button type="button" className="g-icon-btn dc-team-back shrink-0" aria-label="Back to the page" onClick={onBack}><ChevronLeft /></button>}
          <p className="dc-team-title">rival team</p>
        </div>
        {groups.map((group) => {
          const Icon = ROLE_ICON[group.role];
          return (
            <div key={group.role} role="group" aria-label={group.label}>
              <p className="dc-team-role"><Icon />{group.label} — {group.people.length}</p>
              {group.people.map((person) => (
                <button key={person.key} type="button" className="dc-member" data-role={person.role} data-active={person.key === picked || undefined}
                  aria-expanded={person.key === picked} onClick={() => setPicked(person.key === picked ? null : person.key)}>
                  <MemberAvatar person={person} className="dc-member-av" />
                  <span className="dc-member-text">
                    <span className="dc-member-name">{person.name}</span>
                    {person.username && <span className="dc-member-sub">@{person.username}</span>}
                  </span>
                </button>
              ))}
            </div>
          );
        })}
        <div role="group" aria-label="Bot">
          <p className="dc-team-role"><Server />Bot — 1</p>
          <a href={INVITE_URL} className="dc-member" data-role="bot">
            <span className="dc-member-av dc-member-bot" aria-hidden><Bot /></span>
            <span className="dc-member-text">
              <span className="dc-member-name">rival<span className="dc-app-tag">APP</span></span>
              <span className="dc-member-sub">Add to another server</span>
            </span>
          </a>
        </div>
      </div>
      {open && <ProfileCard person={open} onClose={() => setPicked(null)} />}
    </div>
  );
}

/* ------------------------------------------------------------------------------- jump to a setting */

/**
 * Search for the dashboard (hesis, 18:46 on 2026-11-24, a recording of guns.lol's dashboard search: "update ... search for
 * dash ... and whatever's in it"). A sheet that comes up from the bottom on a phone (a box near the top on wide screens):
 * a field, "Search features, pages and actions", then everything the dashboard has, under its group's name: each page with
 * its icon, name, what it does in one line and a tag where it has one, then the quick actions (My server, switch server,
 * Appearance, docs, the support server, the changelog, home, adding rival elsewhere). Typing narrows it to the best
 * matches; arrows and Enter work from the field. Opened by the header's search, the menu's search and Ctrl K.
 */
type FindRow = { key: string; label: string; desc: string; icon: LucideIcon; group: string; tag?: string | undefined; run: () => void };
function QuickSwitcher({ guildId, onClose }: { guildId: string; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const navigate = useNavigate();
  const q = query.trim();
  const rows = useMemo(() => {
    const to = (tab: string) => () => { onClose(); void navigate({ to: "/dashboard/$guildId/$tab", params: { guildId, tab } }); };
    const leave = (href: string, fresh = false) => () => { onClose(); if (fresh) window.open(href, "_blank", "noopener"); else window.location.assign(href); };
    const pages: (FindRow & { tab: NavItem })[] = GUILD_NAV.flatMap((group) => group.items.map((tab) => ({
      key: tab.id, label: tab.label, desc: tab.desc, icon: tab.icon, group: group.group, tag: tab.badge === "PLUS" ? (PREMIUM_ON ? "Premium" : undefined) : tab.badge === "NEW" ? "New" : tab.badge === "BETA" ? "Beta" : undefined, run: to(tab.id), tab,
    })));
    const actions: FindRow[] = [
      { key: "a-server", label: "My server", desc: "Your channels and members, laid out like Discord.", icon: Hash, group: "Quick actions", run: to("server") },
      { key: "a-switch", label: "Switch server", desc: "Pick another server you manage.", icon: Server, group: "Quick actions", run: () => { onClose(); void navigate({ to: "/dashboard" }); } },
      { key: "a-look", label: "Appearance", desc: "Change the dashboard's theme.", icon: Palette, group: "Quick actions", run: () => { onClose(); appearance.open(); } },
      { key: "a-docs", label: "Docs", desc: "Guides to everything rival does.", icon: CircleHelp, group: "Quick actions", run: leave("/docs") },
      { key: "a-support", label: "Support server", desc: "Ask the team on Discord.", icon: Users, group: "Quick actions", run: leave(SUPPORT_URL, true) },
      { key: "a-news", label: "Changelog", desc: "What's new in rival.", icon: Inbox, group: "Quick actions", run: leave("/changelog") },
      { key: "a-home", label: "Home", desc: "Back to rival's home page.", icon: House, group: "Quick actions", run: leave("/") },
      { key: "a-add", label: "Add rival to a server", desc: "Invite rival somewhere else.", icon: UserPlus, group: "Quick actions", run: leave(INVITE_URL) },
    ];
    return { pages, actions };
  }, [guildId, navigate, onClose]);
  const results = useMemo<FindRow[]>(() => {
    if (!q) return [...rows.pages, ...rows.actions];
    const low = q.toLowerCase();
    const pages = rows.pages.map((row) => ({ row, points: score(q, row.tab) + (chanName(row.tab).includes(low) ? 2 : 0) })).filter((entry) => entry.points > 0).sort((a, b) => b.points - a.points).slice(0, 12).map((entry) => entry.row);
    const actions = rows.actions.filter((row) => `${row.label} ${row.desc}`.toLowerCase().includes(low));
    return [...pages, ...actions];
  }, [q, rows]);
  useEffect(() => {
    // Escape closes it wherever the focus is, not only from the field.
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", key);
    };
  }, [onClose]);
  useEffect(() => setAt(0), [q]);
  return (
    <OverlayPortal>
      <div className="dc dc-find-wrap dc-fs" role="dialog" aria-modal="true" aria-label="Search the dashboard">
        <button type="button" className="dc-find-scrim" aria-label="Close" onClick={onClose} />
        <div className="dc-find-box">
          <i className="dc-fs-grab" aria-hidden />
          <label className="dc-find-input">
            <Search />
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search features, pages and actions" aria-label="Search the dashboard"
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") { event.preventDefault(); setAt((n) => Math.min(n + 1, results.length - 1)); }
                else if (event.key === "ArrowUp") { event.preventDefault(); setAt((n) => Math.max(n - 1, 0)); }
                else if (event.key === "Enter") { event.preventDefault(); results[at]?.run(); }
              }} />
            <button type="button" aria-label="Close" onClick={onClose}><X /></button>
          </label>
          <div className="dc-find-list no-scrollbar" role="listbox" aria-label="Results">
            {results.map((row, i) => {
              const Icon = row.icon;
              const head = results[i - 1]?.group !== row.group;
              return (
                <div key={row.key} className="contents">
                  {head && <p className="dc-fs-label">{row.group}</p>}
                  <button type="button" role="option" aria-selected={i === at} className="dc-fs-row" data-active={i === at || undefined} onMouseEnter={() => setAt(i)} onClick={row.run}>
                    <Icon aria-hidden />
                    <span className="min-w-0 flex-1"><b>{row.label}</b><small>{row.desc}</small></span>
                    {row.tag && <em>{row.tag}</em>}
                  </button>
                </div>
              );
            })}
            {!results.length && <p className="dc-find-none">Nothing matches “{query}”. Try other words, like “welcome” or “spam”.</p>}
          </div>
          <p className="dc-find-foot"><kbd>↑</kbd><kbd>↓</kbd> to move <kbd>Enter</kbd> to open <kbd>Esc</kbd> to close</p>
        </div>
      </div>
    </OverlayPortal>
  );
}

/* --------------------------------------------------------------------------------- what's new bar */

const SEEN_UPDATE = "bounty:seen-update";
/** The bar Discord puts over unread messages, here for unread news: the newest update, until you mark it read. */
function WhatsNew() {
  // undefined until the browser's storage has been read, so the bar never flashes for someone who has seen it.
  const [seen, setSeen] = useState<number | undefined>(undefined);
  useEffect(() => {
    try {
      setSeen(Number(window.localStorage.getItem(SEEN_UPDATE)) || 0);
    } catch {
      setSeen(0);
    }
  }, []);
  if (!LATEST || seen === undefined || seen >= LATEST.number) return null;
  const latest = LATEST;
  const read = () => {
    setSeen(latest.number);
    try {
      window.localStorage.setItem(SEEN_UPDATE, String(latest.number));
    } catch {
      /* private mode: it stays read until the page reloads */
    }
  };
  return (
    <div className="dc-new">
      <Link to="/changelog/$number" params={{ number: String(LATEST.number) }} className="dc-new-text" onClick={read}>
        <b>New in {LATEST.version}</b><span className="truncate">{LATEST.title}</span>
      </Link>
      <button type="button" className="dc-new-read" onClick={read}>Mark as Read</button>
    </div>
  );
}

/**
 * The foot of a phone on the settings pages: the homepage's bottom bar (TabBar in site-shell.tsx: a round back button,
 * a pill of icons with where you are in a lighter round, a round menu button), holding the dashboard's own places
 * (hesis, 01:31 on 2026-12-05: "make the entire dashboard match the homepage design"). Back goes back, or to your
 * servers from the overview; search opens "jump to a setting"; the dots open and close the menu.
 */
function DashTabs({ guildId, tab, menuOpen, onMenu, onFind }: { guildId: string; tab: string; menuOpen: boolean; onMenu: () => void; onFind: () => void }) {
  const router = useRouter();
  const back = () => {
    if (menuOpen) return onMenu();
    if (tab !== "overview" && window.history.length > 1) router.history.back();
    else void router.navigate({ to: "/dashboard" });
  };
  const places: { tab: string; label: string; icon: "home" | "spark" | "hash" | "people" }[] = [
    { tab: "overview", label: "Overview", icon: "home" },
    { tab: "assistant", label: "Assistant", icon: "spark" },
    { tab: "server", label: "My server", icon: "hash" },
    { tab: "members", label: "Members", icon: "people" },
  ];
  return (
    <nav aria-label="Dashboard" className="rl-tabbar rd-tabs">
      <button type="button" className="rl-tabround" onClick={back} aria-label={menuOpen ? "Close the menu" : tab === "overview" ? "Your servers" : "Back"}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5 8 12l7 7" /></svg>
      </button>
      <div className="rl-tabpill">
        {places.slice(0, 1).map(({ tab: to, label, icon }) => (
          <Link key={to} to="/dashboard/$guildId/$tab" params={{ guildId, tab: to }} data-on={tab === to || undefined} aria-current={tab === to ? "page" : undefined} aria-label={label} title={label}><TabIcon kind={icon} on={tab === to} /></Link>
        ))}
        <a role="button" tabIndex={0} aria-label="Search settings" title="Search settings" onClick={onFind} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onFind(); } }}><TabIcon kind="search" on={false} /></a>
        {places.slice(1).map(({ tab: to, label, icon }) => (
          <Link key={to} to="/dashboard/$guildId/$tab" params={{ guildId, tab: to }} data-on={tab === to || undefined} aria-current={tab === to ? "page" : undefined} aria-label={label} title={label}><TabIcon kind={icon} on={tab === to} /></Link>
        ))}
      </div>
      <button type="button" className="rl-tabround" onClick={onMenu} aria-label={menuOpen ? "Close the menu" : "Open the menu"} aria-expanded={menuOpen}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden fill="currentColor"><circle cx="5.5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="18.5" cy="12" r="1.9" /></svg>
      </button>
    </nav>
  );
}

/* ------------------------------------------------------------------------------------------ frame */

type Pane = "list" | "page" | "team";
const PANES: Pane[] = ["list", "page", "team"];
const PHONE = "(max-width: 1023px)";
const TEAM_PREF = "bounty:dash-team";

/** True on the phone layout (three panels you swipe between), false on the wide one. False until the browser has said. */
function usePhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(PHONE);
    const read = () => setPhone(media.matches);
    read();
    media.addEventListener("change", read);
    return () => media.removeEventListener("change", read);
  }, []);
  return phone;
}

/** The dashboard frame: channel list, page and member list, side by side on a wide screen and swiped between on a phone. */
export function DashFrame({ sidebar, guild, page, children, plain = false, overlay }: {
  sidebar: (close: () => void, find: () => void) => ReactNode; guild?: DashGuild;
  /** Drawn over the whole frame inside its root, so it keeps the dashboard's theme (Server Settings). */
  overlay?: ReactNode;
  /** `raw`: the label is a real channel's name, shown as it is. `kind`: which channel mark to draw. */
  page: { id: string; label: string; sub?: string; desc?: string | undefined; raw?: boolean; kind?: ChanKind | undefined }; children: ReactNode;
  /** The settings pages: the menu from plain-nav.tsx, no title bar and no member list. Without it, Discord's layout ("My server"). */
  plain?: boolean;
}) {
  const phone = usePhone();
  const [pane, setPane] = useState<Pane>("page");
  const [listOpen, setListOpen] = useState(true);
  // Wide screens: "on" or "off" once the person has chosen; until then the screen's width decides (see styles.css).
  const [team, setTeam] = useState<"on" | "off" | undefined>(undefined);
  const [finding, setFinding] = useState(false);
  const closeFind = useCallback(() => setFinding(false), []);
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const pageBox = useRef<HTMLDivElement>(null);
  const paneNow = useRef(pane);
  paneNow.current = pane;
  const plainNow = useRef(plain);
  plainNow.current = plain;
  const topic = page.sub ?? page.desc;
  const look = useShownLook();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(TEAM_PREF);
      if (saved === "on" || saved === "off") setTeam(saved);
    } catch {
      /* no storage: the width decides */
    }
  }, []);
  // Ctrl K (Cmd K) jumps to a setting from anywhere in the dashboard.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setFinding(true); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  // A new channel: show its page from the top.
  useEffect(() => {
    setPane("page");
    pageBox.current?.scrollTo({ top: 0 });
  }, [page.id]);

  const toggleTeam = () => {
    if (window.matchMedia(PHONE).matches) return setPane(pane === "team" ? "page" : "team");
    const shown = team ? team === "on" : window.matchMedia("(min-width: 1360px)").matches;
    const next = shown ? "off" : "on";
    setTeam(next);
    try {
      window.localStorage.setItem(TEAM_PREF, next);
    } catch {
      /* it still toggles for this visit */
    }
  };

  /* Swiping between the panels on a phone. The row follows the finger, then settles on a panel.
     These are the browser's own listeners, not React's, because a sideways drag has to be claimed
     (preventDefault) while it happens: left alone, a quick one counts as a fling, and the browser
     swallows the tap that follows it. */
  useEffect(() => {
    const frame = root.current;
    if (!frame) return;
    let drag: { x: number; y: number; t: number; sideways: boolean | null; dx: number } | null = null;
    const offsets = () => {
      // The same widths the stylesheet gives the side panels: the whole screen on a phone, a phone's width on a tablet.
      const width = window.innerWidth;
      // The settings menu is a drawer that leaves a strip of the page showing (the same width the stylesheet gives it).
      const list = plainNow.current ? Math.min(width * 0.82, 350) : width < 640 ? width : 420;
      return { list: 0, page: list, team: list + (width < 640 ? width : 360) } as const;
    };
    const settle = () => {
      drag = null;
      const row = track.current;
      if (row) { row.style.transition = ""; row.style.transform = ""; row.style.removeProperty("--dc-tx"); row.removeAttribute("data-drag"); }
    };
    const view = window.visualViewport;
    const zoomed = () => (view?.scale ?? 1) > 1.02;
    // Zoomed in, sideways drags move around the zoomed page instead (see .dc-app[data-zoomed] in styles.css).
    const zoom = () => frame.toggleAttribute("data-zoomed", zoomed());
    const start = (event: TouchEvent) => {
      const touch = event.touches[0];
      // The outer edges of the screen belong to the phone's own back gesture.
      const free = touch && touch.clientX > SWIPE_EDGE && touch.clientX < window.innerWidth - SWIPE_EDGE;
      drag = event.touches.length === 1 && touch && free && !zoomed() && window.matchMedia(PHONE).matches && document.body.style.overflow !== "hidden" && !swipeBlocked(event.target, frame)
        ? { x: touch.clientX, y: touch.clientY, t: event.timeStamp, sideways: null, dx: 0 } : null;
    };
    const move = (event: TouchEvent) => {
      const touch = event.touches[0];
      const row = track.current;
      if (!drag || !touch || !row || drag.sideways === false) return;
      if (event.touches.length !== 1) return settle();
      const dx = touch.clientX - drag.x;
      const dy = touch.clientY - drag.y;
      if (drag.sideways === null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        drag.sideways = Math.abs(dx) > Math.abs(dy) * 1.3;
        if (!drag.sideways) return;
      }
      if (event.cancelable) event.preventDefault();
      drag.dx = dx;
      const at = offsets();
      let x = -at[paneNow.current] + dx;
      // Past either end it drags a third as far, so the edge feels like an edge.
      if (x > 0) x *= 0.3;
      if (x < -at.team) x = -at.team + (x + at.team) * 0.3;
      // The settings pages have no member list to drag to.
      if (plainNow.current && x < -at.page) x = -at.page + (x + at.page) * 0.3;
      row.style.transition = "none";
      row.style.transform = `translate3d(${x}px, 0, 0)`;
      // The settings menu slides over the page: the page reads how far the row has moved and stays where it is (styles.css, "slides over").
      row.style.setProperty("--dc-tx", `${x}px`);
      row.toggleAttribute("data-drag", true);
    };
    const end = (event: TouchEvent) => {
      const now = drag;
      if (!now || !now.sideways) return settle();
      const fast = Math.abs(now.dx) / Math.max(event.timeStamp - now.t, 1) > 0.45 && Math.abs(now.dx) > 36;
      const far = Math.abs(now.dx) > Math.min(120, window.innerWidth * 0.28);
      const next = far || fast ? PANES[PANES.indexOf(paneNow.current) + (now.dx < 0 ? 1 : -1)] : undefined;
      settle();
      if (next && !(plainNow.current && next === "team")) setPane(next);
    };
    // The frame and the page box never scroll sideways: only the track moves the panels. Code that
    // scrolls things into view (or a browser revealing a focused field) can still scroll a box that hides
    // its overflow, which left the panels stuck part way, so any sideways scroll is put straight back.
    const boxes = [frame, pageBox.current].filter((box): box is HTMLDivElement => Boolean(box));
    const square = (event: Event) => {
      const box = event.currentTarget as HTMLElement;
      if (box.scrollLeft) box.scrollLeft = 0;
      if (box === frame && box.scrollTop) box.scrollTop = 0;
    };
    for (const box of boxes) box.addEventListener("scroll", square, { passive: true });
    zoom();
    view?.addEventListener("resize", zoom);
    frame.addEventListener("touchstart", start, { passive: true });
    frame.addEventListener("touchmove", move, { passive: false });
    frame.addEventListener("touchend", end);
    frame.addEventListener("touchcancel", settle);
    return () => {
      for (const box of boxes) box.removeEventListener("scroll", square);
      view?.removeEventListener("resize", zoom);
      frame.removeEventListener("touchstart", start);
      frame.removeEventListener("touchmove", move);
      frame.removeEventListener("touchend", end);
      frame.removeEventListener("touchcancel", settle);
    };
  }, []);

  // Phones: what Discord shows at the top of a channel's details, above its member list.
  const kind = page.kind ?? chanKind(page.id);
  // A real channel is drawn with its own kind's mark and its name as it is.
  const glyph = page.kind === "voice" ? "voicemaster" : page.kind === "news" ? "feeds" : page.id;
  const shownName = plain || page.raw ? page.label : chanName(page);
  const PageIcon = plain ? findTab(page.id)?.icon : undefined;
  const details = (
    <div className="dc-det">
      <p className="dc-det-top">
        <span className="dc-det-tile" aria-hidden><ChanGlyph id={glyph} /></span>
        <span className="min-w-0">
          <b className="dc-det-name">{shownName}</b>
          <span className="dc-det-kind">{kind === "voice" ? "Voice Channel" : kind === "news" ? "Announcement Channel" : "Text Channel"}</span>
        </span>
      </p>
      {topic && <p className="dc-det-topic">{topic}</p>}
    </div>
  );

  return (
    <div ref={root} className={cn("g-dash dc dc-app", !plain && "dc-real")} data-collapsed={(!phone && !listOpen) || undefined} data-team={plain ? "off" : team} data-mode={plain ? "plain" : undefined} data-pane={pane} {...lookAttrs(look.shown)}>
      {/* Wide screens: Discord's title bar. The server in the middle; what's new, help and support on the right. */}
      <div className="dc-title">
        <span aria-hidden />
        <p className="dc-title-name">
          {guild ? <GuildIcon g={guild} size={64} className="dc-title-icon" /> : null}
          <span className="truncate">{guild?.name ?? "bounty"}</span>
        </p>
        <span className="dc-title-btns">
          <Link to="/changelog" className="dc-title-btn" aria-label="What's new in rival" title="What's new"><Inbox /></Link>
          <Link to="/docs" className="dc-title-btn" aria-label="Documentation" title="Documentation"><CircleHelp /></Link>
          <a href={SUPPORT_URL} className="dc-title-btn" aria-label="Support server" title="Support server"><DiscordIcon className="size-[17px]" /></a>
        </span>
      </div>
      <div ref={track} className="dc-track">
        <aside className="dc-pane dc-pane-list dc-fixed" inert={phone && pane !== "list"}>{sidebar(() => setPane("page"), () => setFinding(true))}</aside>
        {/* The panel itself stays put and the box inside it scrolls, so anything a page pins to the screen (position: fixed) is pinned to this panel. */}
        <div className="dc-pane dc-pane-page">
          <div ref={pageBox} className="dc-main">
            <header className="dc-head">
              {plain && guild
                // Like the picture at the top left of the public pages, which opens the drawer: here it is the server's.
                ? <button type="button" className="rd-me dc-phone-only shrink-0" aria-label="Open the menu" onClick={() => setPane("list")}><GuildIcon g={guild} size={64} className="rd-me-icon" /></button>
                : <button type="button" className="g-icon-btn dc-phone-only shrink-0" aria-label={plain ? "Open the menu" : "Open the channel list"} onClick={() => setPane("list")}>{plain ? <MenuIcon /> : <ArrowLeft />}</button>}
              <button type="button" className="g-icon-btn dc-desk-only shrink-0" aria-label={listOpen ? "Hide the channel list" : "Show the channel list"} aria-pressed={!listOpen} onClick={() => setListOpen((value) => !value)}><PanelLeft /></button>
              {plain ? (
                // Settings pages (2026-11-27, after greed's dashboard): where you are as a breadcrumb, server then page,
                // with the docs and the support server on the right. Search lives in the menu.
                <nav className="pd-crumbs" aria-label="Where you are">
                  {guild && <><Link to="/dashboard/$guildId/$tab" params={{ guildId: guild.id, tab: "overview" }} className="pd-crumb pd-crumb-server"><GuildIcon g={guild} size={64} className="pd-crumb-icon" /><span className="truncate">{guild.name}</span></Link><ChevronRight aria-hidden className="pd-crumb-sep" /></>}
                  <span className="pd-crumb pd-crumb-page" aria-current="page">{PageIcon && <PageIcon aria-hidden />}<span className="truncate">{page.label}</span></span>
                </nav>
              ) : (
                <h2 className="dc-head-name" aria-label={page.label}><ChanGlyph id={glyph} /><span className="truncate">{shownName}</span></h2>
              )}
              {topic && <><span className="dc-head-sep" aria-hidden /><p className="dc-head-topic">{topic}</p></>}
              <span className="dc-head-gap" aria-hidden />
              {plain && <Link to="/docs" className="pd-head-btn shrink-0" aria-label="Docs" title="Docs"><BookOpen /></Link>}
              {plain && <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="pd-head-btn shrink-0" aria-label="Support server" title="Support server"><DiscordIcon className="size-[20px]" /></a>}
              {!plain && <button type="button" className="g-icon-btn dc-phone-only shrink-0" aria-label={page.id === "server" ? "Search this channel" : "Jump to a setting"} onClick={() => (page.id === "server" ? window.dispatchEvent(new Event("bounty:channel-search")) : setFinding(true))}><Search /></button>}
              {!plain && <button type="button" className="g-icon-btn dc-head-team shrink-0" aria-label={guild ? "Show or hide the member list" : "Show or hide the rival team"} onClick={toggleTeam}><Users /></button>}
              {!plain && <button type="button" className="dc-find dc-desk-only" onClick={() => (page.id === "server" ? window.dispatchEvent(new Event("bounty:channel-search")) : setFinding(true))}><span>{page.id === "server" ? `Search ${shownName}` : "Search"}</span><Search /></button>}
            </header>
            <WhatsNew />
            <main className="g-dash-main">{children}</main>
          </div>
        </div>
        {/* Tablets show a strip of the page beside an open side panel: it is dimmed, and tapping it comes back to the page. */}
        <button type="button" className="dc-shade" aria-label="Back to the page" tabIndex={-1} onClick={() => setPane("page")} />
        <aside className="dc-pane dc-pane-team" aria-label={guild ? "Members" : "The rival team"} inert={phone && pane !== "team"}>
          {guild ? <ServerMembers guild={guild} onBack={() => setPane("page")} head={details} /> : <TeamList onBack={() => setPane("page")} />}
        </aside>
      </div>
      {plain && guild && <DashTabs guildId={guild.id} tab={page.id} menuOpen={pane === "list"} onMenu={() => setPane(pane === "list" ? "page" : "list")} onFind={() => setFinding(true)} />}
      {finding && guild && <QuickSwitcher guildId={guild.id} onClose={closeFind} />}
      {look.open && <AppearanceDialog />}
      {overlay}
    </div>
  );
}
