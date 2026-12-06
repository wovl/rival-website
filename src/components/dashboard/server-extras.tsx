// The rest of Discord's server screens for "My server" (hesis, 20:33 on 2026-12-03): who is in each voice channel,
// unread marks, the menu you get holding down (or right-clicking) a channel, channel search with Discord's tabs, and the
// Server Boosts screen. Everything is read from the bot (its modules/dashboard/channelview.js: voice, channels/last,
// channels/:id/search, boosters), which only answers about channels the person can see in Discord. Styles: dz-* in the
// "MY SERVER, DRAWN LIKE DISCORD" block of styles.css.
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, FileText, Hash, Headphones, Link2, MessageSquare, MicOff, Pin, Search, Settings as SettingsIcon, Video, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { botApi } from "@/lib/bot-api";
import { cn } from "@/lib/utils";
import type { RealChannel } from "./server-view";

/* ------------------------------------------------------------------ an overlay inside the dashboard frame */

/** Draws its children into the dashboard's own root, so they keep its colours and sit over every panel. */
export function InFrame({ children }: { children: ReactNode }) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  useEffect(() => setRoot(document.querySelector<HTMLElement>(".dc-app") ?? document.body), []);
  return root ? createPortal(children, root) : null;
}

/** A sheet from the bottom on a phone and a box in the middle on a computer, closed by the shade, its X or Escape. */
export function DzSheet({ title, onClose, children, wide, full, foot }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean; full?: boolean; foot?: ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <InFrame>
      <div className="dz-sheet" role="dialog" aria-modal="true" data-wide={wide || undefined} data-full={full || undefined}>
        <button type="button" className="dz-sheet-shade" aria-label="Close" onClick={onClose} />
        <div className="dz-sheet-box">
          <span className="dz-sheet-grip" aria-hidden />
          <div className="dz-sheet-head"><button type="button" className="dz-sheet-x dz-sheet-x-left" aria-label="Close" onClick={onClose}><X /></button><b>{title}</b><button type="button" className="dz-sheet-x" aria-label="Close" onClick={onClose}><X /></button></div>
          <div className="dz-sheet-body">{children}</div>
          {foot && <div className="dz-sheet-foot">{foot}</div>}
        </div>
      </div>
    </InFrame>
  );
}

/* ------------------------------------------------------------------ voice */

export type VoiceUser = { id: string; name: string; avatar: string; bot: boolean; muted: boolean; deafened: boolean; streaming: boolean; video: boolean };
export function useVoice(guildId: string) {
  return useQuery({ queryKey: ["dz-voice", guildId], queryFn: () => botApi<{ channels: Record<string, VoiceUser[]> }>(`guilds/${guildId}/voice`), refetchInterval: 15_000, retry: 1, staleTime: 10_000 });
}

/** The people in a voice channel, listed under it as Discord does. */
export function VoiceList({ people }: { people: VoiceUser[] }) {
  return (
    <div className="dz-vc">
      {people.map((p) => (
        <div key={p.id} className="dz-vc-user">
          <img src={p.avatar} alt="" />
          <span className="dz-vc-name">{p.name}</span>
          {p.streaming && <span className="dz-vc-live">LIVE</span>}
          {p.video && <Video aria-label="Camera on" />}
          {p.deafened ? <Headphones className="dz-vc-off" aria-label="Deafened" /> : p.muted ? <MicOff className="dz-vc-off" aria-label="Muted" /> : null}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ unread */

/** The newest message in each text channel, asked for every 30 seconds. */
export function useLast(guildId: string) {
  return useQuery({ queryKey: ["dz-last", guildId], queryFn: () => botApi<{ last: Record<string, string> }>(`guilds/${guildId}/channels/last`), refetchInterval: 30_000, retry: 1, staleTime: 15_000 });
}
const seenKey = (guildId: string) => `bounty.seen.${guildId}`;
function readSeen(guildId: string): Record<string, string> {
  try { const v = JSON.parse(localStorage.getItem(seenKey(guildId)) ?? "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
/** Remembers, in this browser, the newest message you've seen in a channel. */
export function markSeen(guildId: string, channelId: string, messageId: string | undefined) {
  if (!messageId || !/^\d{17,20}$/.test(messageId)) return;
  const all = readSeen(guildId);
  if (all[channelId] && BigInt(all[channelId]) >= BigInt(messageId)) return;
  all[channelId] = messageId;
  try { localStorage.setItem(seenKey(guildId), JSON.stringify(all)); } catch { /* not kept */ }
  window.dispatchEvent(new Event("bounty:seen"));
}
/** Which channels have something newer than you last saw here. A channel you've never opened here isn't marked. */
export function useUnread(guildId: string) {
  const last = useLast(guildId);
  const [seen, setSeen] = useState<Record<string, string>>({});
  useEffect(() => {
    const read = () => setSeen(readSeen(guildId));
    read();
    window.addEventListener("bounty:seen", read);
    return () => window.removeEventListener("bounty:seen", read);
  }, [guildId]);
  return useMemo(() => {
    const out = new Set<string>();
    for (const [id, newest] of Object.entries(last.data?.last ?? {})) {
      const mine = seen[id];
      try { if (mine && BigInt(newest) > BigInt(mine)) out.add(id); } catch { /* bad id */ }
    }
    return { unread: out, last: last.data?.last ?? {} };
  }, [last.data, seen]);
}

/* ------------------------------------------------------------------ the channel menu */

export function ChannelMenu({ guildId, channel, newest, onClose }: { guildId: string; channel: RealChannel; newest?: string | undefined; onClose: () => void }) {
  const link = `https://discord.com/channels/${guildId}/${channel.id}`;
  const copy = (text: string, what: string) => {
    void navigator.clipboard?.writeText(text).then(() => toast.success(`${what} copied.`), () => toast.error("Couldn't copy that here."));
    onClose();
  };
  return (
    <DzSheet title={<span className="dz-menu-title"><Hash />{channel.name}</span>} onClose={onClose}>
      <div className="dz-menu">
        {newest && <button type="button" className="dz-menu-row" onClick={() => { markSeen(guildId, channel.id, newest); onClose(); }}><Check /> Mark as read</button>}
        <button type="button" className="dz-menu-row" onClick={() => copy(link, "Link")}><Link2 /> Copy link</button>
        <button type="button" className="dz-menu-row" onClick={() => copy(channel.id, "Channel ID")}><Copy /> Copy channel ID</button>
        <a className="dz-menu-row" href={link} target="_blank" rel="noopener noreferrer" onClick={onClose}><ExternalLink /> Open in Discord</a>
      </div>
    </DzSheet>
  );
}

/** Long-press on touch, right-click with a mouse. A long-press doesn't also count as a tap. */
export function useHold(open: () => void) {
  const timer = useRef(0);
  const held = useRef(false);
  const clear = () => window.clearTimeout(timer.current);
  return {
    onPointerDown: (e: React.PointerEvent) => {
      held.current = false;
      if (e.pointerType !== "touch") return;
      timer.current = window.setTimeout(() => { held.current = true; navigator.vibrate?.(10); open(); }, 450);
    },
    onPointerUp: clear, onPointerLeave: clear, onPointerCancel: clear,
    onPointerMove: (e: React.PointerEvent) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clear(); },
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); clear(); open(); },
    /** Call at the start of the click handler: true means the long-press already happened. */
    wasHeld: () => { const h = held.current; held.current = false; return h; },
  };
}

/* ------------------------------------------------------------------ channel search */

type Who = { name: string; avatar: string | null };
type FoundMessage = { id: string; at: string; author: Who & { color: string | null }; content: string; attachments: { name: string }[]; embeds: { title: string | null; description: string | null }[] };
type FoundMedia = { id: string; name: string; url: string; proxy: string | null; kind: string; width: number | null; height: number | null; author: Who; at: string };
type FoundLink = { id: string; url: string; host: string; author: Who; at: string };
type FoundThread = { id: string; name: string; messages: number | null; archived: boolean; at: string | null };
type Found = { tab: string; items: (FoundMessage | FoundMedia | FoundLink | FoundThread)[]; looked: number | null };

const TABS: { id: string; label: string; icon: typeof Search }[] = [
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "media", label: "Media", icon: Video },
  { id: "pins", label: "Pins", icon: Pin },
  { id: "threads", label: "Threads", icon: Hash },
  { id: "links", label: "Links", icon: Link2 },
  { id: "files", label: "Files", icon: FileText },
];
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
const plain = (s: string) => s.replace(/<a?:(\w+):\d+>/g, ":$1:").replace(/<@!?(\d+)>/g, "@someone").replace(/<#\d+>/g, "#channel").replace(/<@&\d+>/g, "@role").replace(/[*_~`|]/g, "");
const size = (n: number) => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : n > 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`);

export function ChannelSearch({ guildId, channel, onClose }: { guildId: string; channel: RealChannel; onClose: () => void }) {
  const [tab, setTab] = useState("messages");
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => { const t = window.setTimeout(() => setQ(typed.trim()), 300); return () => window.clearTimeout(t); }, [typed]);
  const needsWords = tab === "messages" && !q;
  const found = useQuery({
    queryKey: ["dz-search", guildId, channel.id, tab, q],
    queryFn: () => botApi<Found>(`guilds/${guildId}/channels/${channel.id}/search?tab=${tab}${q ? `&q=${encodeURIComponent(q)}` : ""}`),
    enabled: !needsWords, retry: false, staleTime: 15_000,
  });
  const open = (messageId: string) => window.open(`https://discord.com/channels/${guildId}/${channel.id}/${messageId}`, "_blank", "noopener");
  return (
    <DzSheet title={`Search #${channel.name}`} onClose={onClose} wide>
      <label className="dz-search">
        <Search aria-hidden />
        <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={`Search #${channel.name}`} maxLength={100} aria-label="Search" />
        {typed && <button type="button" aria-label="Clear" onClick={() => setTyped("")}><X /></button>}
      </label>
      <div className="dz-tabs" role="tablist">
        {TABS.map(({ id, label }) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="dz-tab" onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <div className="dz-results">
        {needsWords ? <p className="dz-empty">Type to search the newest messages in #{channel.name}.</p>
          : found.isPending ? <p className="dz-empty">Searching…</p>
          : found.error ? <p className="dz-empty">{(found.error as Error).message}</p>
          : !found.data.items.length ? <p className="dz-empty">{tab === "pins" ? "Nothing is pinned here." : tab === "threads" ? "No threads here." : "Nothing found."}</p>
          : tab === "media" ? (
            <div className="dz-media">
              {(found.data.items as FoundMedia[]).map((m) => (
                <button key={m.id} type="button" className="dz-media-item" onClick={() => open(m.id.split(":")[0]!)} title={`${m.author.name} · ${when(m.at)}`}>
                  {m.kind === "video" ? <video src={m.url} muted preload="metadata" /> : <img src={m.proxy ?? m.url} alt={m.name} loading="lazy" />}
                </button>
              ))}
            </div>
          ) : tab === "files" ? (
            (found.data.items as (FoundMedia & { size: number })[]).map((f) => (
              <a key={f.id} className="dz-file" href={f.url} target="_blank" rel="noopener noreferrer">
                <FileText /><span className="min-w-0"><b>{f.name}</b><small>{size(f.size)} · {f.author.name} · {when(f.at)}</small></span>
              </a>
            ))
          ) : tab === "links" ? (
            (found.data.items as FoundLink[]).map((l) => (
              <a key={l.id} className="dz-file" href={l.url} target="_blank" rel="noopener noreferrer nofollow">
                <Link2 /><span className="min-w-0"><b>{l.host || l.url}</b><small>{l.url}</small><small>{l.author.name} · {when(l.at)}</small></span>
              </a>
            ))
          ) : tab === "threads" ? (
            (found.data.items as FoundThread[]).map((t) => (
              <a key={t.id} className="dz-file" href={`https://discord.com/channels/${guildId}/${t.id}`} target="_blank" rel="noopener noreferrer">
                <Hash /><span className="min-w-0"><b>{t.name}</b><small>{t.messages != null ? `${t.messages} messages · ` : ""}{t.archived ? "Archived" : "Active"}{t.at ? ` · ${when(t.at)}` : ""}</small></span>
              </a>
            ))
          ) : (
            (found.data.items as FoundMessage[]).map((m) => (
              <button key={m.id} type="button" className="dz-hit" onClick={() => open(m.id)}>
                {m.author.avatar ? <img src={m.author.avatar} alt="" /> : <span className="dz-hit-av" />}
                <span className="min-w-0 flex-1">
                  <span className="dz-hit-top"><b style={m.author.color ? { color: m.author.color } : undefined}>{m.author.name}</b><small>{when(m.at)}</small></span>
                  <span className="dz-hit-text">{plain(m.content) || m.embeds[0]?.title || m.embeds[0]?.description || (m.attachments.length ? m.attachments.map((a) => a.name).join(", ") : "")}</span>
                </span>
              </button>
            ))
          )}
        {found.data?.looked != null && found.data.items.length > 0 && <p className="dz-note">Searched the newest {found.data.looked} messages. Older ones are in Discord's own search.</p>}
      </div>
    </DzSheet>
  );
}

/* ------------------------------------------------------------------ server boosts */

/** Discord's boost gem: a hexagon inside a hexagon. */
export function BoostGem({ className, on = true }: { className?: string; on?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("dz-gem", !on && "dz-gem-off", className)} aria-hidden>
      <path d="M12 2.2 20.5 7v10L12 21.8 3.5 17V7z" fill="currentColor" />
      <path d="M12 6.4 16.8 9.2v5.6L12 17.6l-4.8-2.8V9.2z" fill="var(--dz-gem-in, #fff)" opacity=".9" />
      <path d="M12 8.6 14.9 10.3v3.4L12 15.4l-2.9-1.7v-3.4z" fill="currentColor" />
    </svg>
  );
}

// Discord's boost levels and what each brings, as Discord's own Server Boosts screen lists them (hesis's screenshots,
// 20:52 on 2026-12-03, and Discord's Server Boosting FAQ): levels at 2, 7 and 14 boosts, and the extras that cost 3.
const LEVELS = [
  { level: 1, need: 2, perks: [["😊", "100 Emoji Slots"], ["🔊", "24 Soundboard Slots"], ["GIF", "Animated Server Icon"], ["🎧", "Better Quality Audio"]] },
  { level: 2, need: 7, perks: [["🖥", "HD Streaming"], ["⬆", "50MB File Uploads"], ["🎭", "Custom Role Icons"], ["🖼", "Server Banner"]] },
  { level: 3, need: 14, perks: [["😊", "250 Emoji Slots"], ["🔗", "Custom Invite Link"], ["✨", "Animated Server Banner"], ["🎧", "Best Quality Audio"]] },
] as const;
const EXTRAS = [
  { id: "GUILD_TAGS", title: "Server Tag", text: "Let your members represent your server everywhere on Discord.", cost: "3 Boosts", art: "tag" },
  { id: "GUILD_TAGS_BADGE_PACK", title: "Server Tag Badge Packs", text: "Stand out with special, themed badge packs for your Server Tag.", cost: "3 Boosts", art: "badge" },
  { id: "ENHANCED_ROLE_COLORS", title: "Enhanced Role Styles", text: "Gradient and glowing colours for your roles' names.", cost: "3 Boosts", art: "role" },
] as const;
type Boosters = { boosts: number; tier: number; boosters: { id: string; name: string; avatar: string; since: string }[]; known: number; total: number; features?: string[] };
/** The Boost Goal's number: the next level, or past level 3 the next 3 boosts, since each extra perk costs 3. */
export const boostGoal = (boosts: number) => (boosts < 2 ? 2 : boosts < 7 ? 7 : boosts < 14 ? 14 : (Math.floor(boosts / 3) + 1) * 3);
const longWhen = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const t = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === today.toDateString()) return `Today at ${t}`;
  if (d.toDateString() === y.toDateString()) return `Yesterday at ${t}`;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

export function BoostPanel({ guildId, name, tier, boosts, onClose }: { guildId: string; name: string; tier: number; boosts: number; onClose: () => void }) {
  const data = useQuery({ queryKey: ["dz-boosters", guildId], queryFn: () => botApi<Boosters>(`guilds/${guildId}/boosters`), staleTime: 60_000, retry: 1 });
  const count = data.data?.boosts ?? boosts;
  const level = data.data?.tier ?? tier;
  const features = new Set(data.data?.features ?? []);
  const boosters = data.data?.boosters ?? [];
  void name;
  return (
    <DzSheet title="Server Boosts" onClose={onClose} wide full foot={<a className="dz-bs-cta" href={`https://discord.com/channels/${guildId}`} target="_blank" rel="noopener noreferrer">Boost This Server</a>}>
      <div className="dz-bs">
        <div className="dz-bs-stats">
          <div><b><BoostGem />{count.toLocaleString()}</b><span>Boosts</span></div>
          <div><b><BoostGem on={false} />{level}</b><span>Level</span></div>
          <div><b><BoostGem on={false} />{data.data ? boosters.length.toLocaleString() : "…"}</b><span>Boosters</span></div>
        </div>
        <h3 className="dz-bs-h">Levels</h3>
        <p className="dz-bs-p">Your server will automatically "level up" once it has enough Boosts.</p>
        <div className="dz-bs-levels" data-noswipe="">
          {LEVELS.map((l, i) => {
            const on = count >= l.need;
            const prev = i ? LEVELS[i - 1]!.need : 0;
            return (
              <div key={l.level} className="dz-bs-level" data-on={on || undefined}>
                <div className="dz-bs-line"><span><BoostGem /></span><i style={{ width: `${Math.round(Math.max(0, Math.min(1, (count - prev) / (l.need - prev))) * 100)}%` }} /></div>
                <b className="dz-bs-lname">Level {l.level}</b>
                <ul>{l.perks.map(([icon, text]) => <li key={text}><span>{icon}</span>{text}</li>)}</ul>
                <p className="dz-bs-more">…and more!</p>
                <p className="dz-bs-foot"><span><BoostGem />{l.need - prev} {l.need - prev === 1 ? "Boost" : "Boosts"}</span>{on && <em><Check /> Enabled</em>}</p>
              </div>
            );
          })}
        </div>
        <h3 className="dz-bs-h">Additional Perks</h3>
        <p className="dz-bs-p">Individual perks that can be unlocked using available Boosts. No level required.</p>
        <div className="dz-bs-extras">
          {EXTRAS.map((x) => {
            const on = features.has(x.id);
            return (
              <div key={x.id} className="dz-bs-extra" data-on={on || undefined}>
                <div className="dz-bs-art" data-art={x.art}>
                  {x.art === "tag" ? <span className="dz-bs-tagart"><span>⬢</span>TAG</span> : x.art === "badge" ? <span className="dz-bs-tagart dz-bs-tagart-2"><span>♛</span>KING</span> : <span className="dz-bs-roleart">Role name</span>}
                </div>
                <div className="dz-bs-extra-text">
                  <b>{x.title}</b>
                  <p>{x.text}</p>
                  <p className="dz-bs-foot"><span><BoostGem />{x.cost}</span>{on && <em><Check /> Enabled</em>}</p>
                </div>
              </div>
            );
          })}
        </div>
        <h3 className="dz-bs-h">Recent Activity</h3>
        {data.isPending ? <p className="dz-empty">Loading…</p> : !boosters.length ? <p className="dz-empty">rival doesn't know who is boosting yet.</p> : (
          <div className="dz-bs-activity">
            {boosters.map((b) => (
              <p key={b.id}><BoostGem /><b>{b.name}</b> gave a boost.<small>{longWhen(b.since)}</small></p>
            ))}
          </div>
        )}
      </div>
    </DzSheet>
  );
}

/* ------------------------------------------------------------------ the server sheet (tapping the server's name on a phone) */

type SheetGuild = { id: string; name: string; icon: string | null; banner?: string | null | undefined; members?: number | null | undefined; online?: number | null | undefined };

/** Discord's server sheet: banner, picture, name and counts, four round buttons, then the rows. Only what rival can really
 *  do: Boosts and Settings open rival's screens, Mark As Read clears every unread mark here, the copy rows copy. */
export function ServerSheet({ guild, iconUrl, bannerUrl, onClose, onBoosts, onSettings, onBrowse, links }: {
  guild: SheetGuild; iconUrl: string | null; bannerUrl: string | null; onClose: () => void; onBoosts?: (() => void) | undefined; onSettings?: (() => void) | undefined; onBrowse?: (() => void) | undefined;
  links: ReactNode;
}) {
  const { last } = useUnread(guild.id);
  const copy = (text: string | null, what: string) => {
    if (!text) return;
    void navigator.clipboard?.writeText(text).then(() => toast.success(`${what} copied.`), () => toast.error("Couldn't copy that here."));
  };
  const allRead = () => { for (const [id, newest] of Object.entries(last)) markSeen(guild.id, id, newest); toast.success("Marked as read."); onClose(); };
  return (
    <DzSheet title={guild.name} onClose={onClose}>
      <div className="dz-ss">
        <div className="dz-ss-banner">{bannerUrl && <img src={bannerUrl} alt="" />}</div>
        <div className="dz-ss-icon">{iconUrl ? <img src={iconUrl} alt="" /> : <span>{guild.name.slice(0, 2)}</span>}</div>
        <p className="dz-ss-name">{guild.name}</p>
        {guild.members != null && (
          <p className="dz-ss-counts">{guild.online != null && <><i data-on />{guild.online.toLocaleString()} Online</>}<i />{guild.members.toLocaleString()} Members</p>
        )}
        <div className="dz-ss-btns">
          {onBoosts && <button type="button" onClick={() => { onClose(); onBoosts(); }}><span><BoostGem /></span>Boosts</button>}
          {onSettings && <button type="button" onClick={() => { onClose(); onSettings(); }}><span><SettingsIcon /></span>Settings</button>}
          {onBrowse && <button type="button" onClick={() => { onClose(); onBrowse(); }}><span><Search /></span>rival</button>}
          <button type="button" onClick={() => copy(guild.id, "Server ID")}><span><Copy /></span>Copy ID</button>
        </div>
        <div className="dz-menu">
          <button type="button" className="dz-menu-row" onClick={allRead}><Check /> Mark As Read</button>
          {onBrowse && <button type="button" className="dz-menu-row" onClick={() => { onClose(); onBrowse(); }}><Search /> Browse rival's settings</button>}
        </div>
        <p className="dz-sub">Developer Mode</p>
        <div className="dz-menu">
          <button type="button" className="dz-menu-row" onClick={() => copy(guild.id, "Server ID")}><Copy /> Copy Server ID</button>
          {iconUrl && <button type="button" className="dz-menu-row" onClick={() => copy(iconUrl, "Server icon link")}><Link2 /> Copy Server Icon Image Link</button>}
          {bannerUrl && <button type="button" className="dz-menu-row" onClick={() => copy(bannerUrl, "Server banner link")}><Link2 /> Copy Server Banner Image Link</button>}
        </div>
        <div className="dz-menu dz-ss-links" onClick={onClose}>{links}</div>
      </div>
    </DzSheet>
  );
}
