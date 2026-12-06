// "My server" on the dashboard: the server's own channels in Discord's layout, and what the page shows
// when one is picked. hesis asked for this on 2026-11-22: the settings moved to their own menu
// (plain-nav.tsx), and this view shows the server as its members see it. Since 18:10 on 2026-11-23 a channel
// shows its messages too (channel-chat.tsx), for anyone who can read that channel in Discord.
import { Link } from "@tanstack/react-router";
import { ChevronDown, Hash, Image as ImageIcon, Megaphone, MessagesSquare, Radio, Settings, Volume2, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { ChannelChat } from "./channel-chat";
import { ChannelMenu, ChannelSearch, VoiceList, markSeen, useHold, useUnread, useVoice, type VoiceUser } from "./server-extras";

/** A channel as Discord lists it: `type` is Discord's own number, `parent` its category. */
export type RealChannel = { id: string; name: string; type: number; parent?: string | null; position?: number };
export type RealKind = "text" | "news" | "voice" | "stage" | "forum" | "media";

export const realKind = (type: number): RealKind => (type === 2 ? "voice" : type === 13 ? "stage" : type === 5 ? "news" : type === 15 ? "forum" : type === 16 ? "media" : "text");
const ICON: Record<RealKind, LucideIcon> = { text: Hash, news: Megaphone, voice: Volume2, stage: Radio, forum: MessagesSquare, media: ImageIcon };
const KIND_NAME: Record<RealKind, string> = { text: "Text Channel", news: "Announcement Channel", voice: "Voice Channel", stage: "Stage Channel", forum: "Forum Channel", media: "Media Channel" };
const spoken = (c: RealChannel) => c.type === 2 || c.type === 13;
// Discord's order: text-like channels first, then voice, each by position.
const order = (a: RealChannel, b: RealChannel) => Number(spoken(a)) - Number(spoken(b)) || (a.position ?? 0) - (b.position ?? 0) || a.id.localeCompare(b.id);

/** The channels as Discord arranges them: the ones outside any category, then each category with its own. */
export function arrange(all: RealChannel[]) {
  const listed = all.filter((c) => [0, 2, 5, 13, 15, 16].includes(c.type));
  const cats = all.filter((c) => c.type === 4).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  return {
    loose: listed.filter((c) => !c.parent || !cats.some((cat) => cat.id === c.parent)).sort(order),
    cats: cats.map((cat) => ({ cat, items: listed.filter((c) => c.parent === cat.id).sort(order) })).filter((group) => group.items.length),
  };
}

/** The channel the view opens on: the first one you can read text in. */
export function firstChannel(all: RealChannel[]) {
  const { loose, cats } = arrange(all);
  const every = [...loose, ...cats.flatMap((group) => group.items)];
  return every.find((c) => !spoken(c)) ?? every[0];
}

/** The server's channel list, for the Discord-style sidebar. */
export function RealChannels({ guildId, channels, value, onPick, q }: { guildId: string; channels: RealChannel[]; value?: string | null | undefined; onPick?: ((id: string) => void) | undefined; q: string }) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const { loose, cats } = arrange(channels);
  const match = (c: RealChannel) => !q || c.name.toLowerCase().includes(q);
  const voice = useVoice(guildId);
  const { unread, last } = useUnread(guildId);
  const [menu, setMenu] = useState<RealChannel | null>(null);
  const row = (c: RealChannel) => <ChannelRow key={c.id} c={c} active={c.id === value} unread={unread.has(c.id) && c.id !== value} people={voice.data?.channels[c.id]} onPick={() => onPick?.(c.id)} onMenu={() => setMenu(c)} />;
  const nothing = q && !loose.some(match) && !cats.some((group) => group.items.some(match));
  return (
    <>
      {!q && (
        <Link to="/dashboard/$guildId/$tab" params={{ guildId, tab: "overview" }} className="dc-ch dc-browse">
          <Settings /><span className="dc-ch-name">rival settings</span>
        </Link>
      )}
      {loose.filter(match).map(row)}
      {cats.map(({ cat, items }) => {
        const shown = items.filter(match);
        if (!shown.length) return null;
        const shut = Boolean(closed[cat.id]) && !q;
        return (
          <div key={cat.id}>
            <button type="button" className="dc-cat" aria-expanded={!shut} onClick={() => setClosed((now) => ({ ...now, [cat.id]: !now[cat.id] }))}>{cat.name}<ChevronDown /></button>
            {/* A closed category still shows the channel you are in, the way Discord does. */}
            {shown.filter((c) => !shut || c.id === value).map(row)}
          </div>
        );
      })}
      {nothing && <p className="px-3 py-8 text-center text-[14px] font-light text-[#8d8d93]">No channels match “{q}”.</p>}
      {!channels.length && <p className="px-3 py-8 text-center text-[14px] font-light text-[#8d8d93]">Loading your channels…</p>}
      {menu && <ChannelMenu guildId={guildId} channel={menu} newest={unread.has(menu.id) ? last[menu.id] : undefined} onClose={() => setMenu(null)} />}
    </>
  );
}

/** One channel in the list: unread ones are white with Discord's little pill at the edge, voice channels show who is in them,
 *  and holding one down (or right-clicking it) opens its menu. */
function ChannelRow({ c, active, unread, people, onPick, onMenu }: { c: RealChannel; active: boolean; unread: boolean; people?: VoiceUser[] | undefined; onPick: () => void; onMenu: () => void }) {
  const Icon = ICON[realKind(c.type)];
  const hold = useHold(onMenu);
  const { wasHeld, ...handlers } = hold;
  return (
    <>
      <button type="button" className="dc-ch" data-active={active || undefined} data-unread={unread || undefined} aria-current={active ? "page" : undefined}
        onClick={() => { if (!wasHeld()) onPick(); }} {...handlers}>
        {unread && <i className="dz-unread" aria-label="New messages" />}
        <Icon /><span className="dc-ch-name">{c.name}</span>
      </button>
      {people && people.length > 0 && <VoiceList people={people} />}
    </>
  );
}

/**
 * What a channel shows: its messages, the way Discord shows them (ChannelChat). A forum or media channel has
 * no messages of its own (its posts are threads), so it says so and opens in Discord.
 */
export function ServerView({ guildId, channel }: { guildId: string; channel?: RealChannel | undefined }) {
  if (!channel) return <div className="sv"><p className="sv-wait">Loading your server…</p></div>;
  const kind = realKind(channel.type);
  const Icon = ICON[kind];
  if (kind === "forum" || kind === "media") {
    return (
      <div className="sv">
        <div className="sv-start">
          <span className="sv-tile" aria-hidden><Icon /></span>
          <h1>{channel.name}</h1>
          <p>{KIND_NAME[kind]}. Its posts are threads, which open in Discord.</p>
        </div>
        <a className="sv-box sv-box-link" href={`https://discord.com/channels/${guildId}/${channel.id}`} target="_blank" rel="noopener noreferrer">Open {channel.name} <span>in Discord</span></a>
      </div>
    );
  }
  return <ChatWithExtras guildId={guildId} channel={channel} glyph={<Icon />} />;
}

/** The chat, plus what goes with it: opening a channel marks it read (in this browser), and the header's search opens
 *  Discord's channel search (DashFrame sends "bounty:channel-search"). */
function ChatWithExtras({ guildId, channel, glyph }: { guildId: string; channel: RealChannel; glyph: React.ReactNode }) {
  const { last } = useUnread(guildId);
  const [search, setSearch] = useState(false);
  const newest = last[channel.id];
  useEffect(() => { markSeen(guildId, channel.id, newest); }, [guildId, channel.id, newest]);
  useEffect(() => {
    const open = () => setSearch(true);
    window.addEventListener("bounty:channel-search", open);
    return () => window.removeEventListener("bounty:channel-search", open);
  }, []);
  return (
    <>
      <ChannelChat key={channel.id} guildId={guildId} channel={channel} glyph={glyph} />
      {search && <ChannelSearch guildId={guildId} channel={channel} onClose={() => setSearch(false)} />}
    </>
  );
}
