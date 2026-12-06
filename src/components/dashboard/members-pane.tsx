// The dashboard's member list on a server: the server's own members down the right-hand side, laid
// out the way Discord lays them out, and a ban from a member's card.
//
//   the list   online members under their highest hoisted role, then Online, then Offline. Names in
//              their highest coloured role's colour (two or three colours for gradient and
//              holographic roles), the role icon, the picture with a status dot (a phone when they
//              are only on their phone), and their custom status or what they are playing. Like
//              Discord, offline members are listed only in servers of 1,000 or fewer; the search finds
//              anyone. The bot reads it all from Discord (dist/modules/dashboard/memberlist.js), at
//              most once every 40 seconds per server, so the list is a few seconds behind at worst.
//              On a phone it is Discord's channel details: the channel you are on, a Members tab, and
//              each group as a card.
//   the card   banner, picture, names, status, roles, when they joined, and what you may do to them
//              through bounty: time out (or lift it), kick, ban, and give or take roles. A button you
//              can't use is greyed out and says why when pressed; rival checks everything again.
//              On a phone it slides up from the bottom as a sheet, the way Discord's profiles do.
//
// Styles are under "dc-mem" / "dc-mc" in styles.css.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Clock, Copy, Crown, Gamepad2, Gavel, Music, Plus, Radio, RefreshCw, Search, Settings, Smartphone, Trophy, Tv, UserMinus, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";
import { DiscordIcon } from "@/components/icons";
import { badgeUrl, type Badge } from "@/lib/badges";
import { botApi } from "@/lib/bot-api";
import { guildIcon } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { DashGuild } from "./shell";

type Status = "online" | "idle" | "dnd" | "offline";
type Activity = { text: string; emoji: { url: string | null; name: string | null } | null } | null;
type Colors = { color: string | null; color2?: string | null; color3?: string | null };
export type ListMember = Colors & {
  id: string; name: string; username: string; avatar: string; animated: boolean; bot: boolean; owner: boolean;
  status: Status; mobile: boolean; activity: Activity; roleIcon: { url: string | null; emoji: string | null; name: string } | null; top: number;
  timedOut: boolean;
};
type Group = { id: string; name: string; count: number; hidden: number; members: ListMember[]; color?: string | null; icon?: string | null; emoji?: string | null };
type Who = { id: string | null; owner?: boolean; canBan: boolean; canKick: boolean; canTimeout: boolean; canRoles: boolean; top: number };
type MemberListData = {
  total: number; online: number; listed: number; showOffline: boolean; partial: boolean; stale: boolean; at: number; limit: number;
  ownerId: string; groups: Group[]; viewer: Who & { owner: boolean }; bot: Who;
};
type CardRole = Colors & { id: string; name: string; icon: string | null; emoji: string | null; editable?: boolean };
type CardActivity = {
  type: number; name: string; details: string | null; state: string | null; image: string | null; small: string | null; imageText: string | null;
  start: number | null; end: number | null; emoji: { name: string | null; id: string | null; animated: boolean } | null;
};
type MutualServer = { id: string; name: string; icon: string | null; members: number | null };
type MemberCardData = ListMember & {
  badges: Badge[]; activities: CardActivity[]; mutualServers: MutualServer[];
  roles: CardRole[]; assignable: CardRole[]; admin: boolean; joinedAt: string | null; createdAt: string | null; boostingSince: string | null; timedOutUntil: string | null;
  banner: string | null; bannerAnimated: boolean; accent: string | null;
};

const STEP = 300;
export const STATUS_LABEL: Record<Status, string> = { online: "Online", idle: "Idle", dnd: "Do Not Disturb", offline: "Offline" };
/** Discord's own choices for "delete message history". */
const DELETE_CHOICES: { value: number; label: string }[] = [
  { value: 0, label: "Don't delete any" }, { value: 3600, label: "Previous hour" }, { value: 21600, label: "Previous 6 hours" },
  { value: 43200, label: "Previous 12 hours" }, { value: 86400, label: "Previous 24 hours" }, { value: 259200, label: "Previous 3 days" },
  { value: 604800, label: "Previous 7 days" },
];
/** Discord's own timeout lengths, in seconds. */
const TIMEOUT_CHOICES: { value: number; label: string }[] = [
  { value: 60, label: "60 seconds" }, { value: 300, label: "5 minutes" }, { value: 600, label: "10 minutes" },
  { value: 3600, label: "1 hour" }, { value: 86400, label: "1 day" }, { value: 604800, label: "1 week" },
];

/** A name in its role colour: one colour as it is, two or three as a gradient across the letters. */
export function nameStyle(c: Colors): CSSProperties | undefined {
  if (c.color && c.color2) {
    const stops = [c.color, c.color2, c.color3, c.color3 ? c.color : null].filter(Boolean).join(", ");
    return { backgroundImage: `linear-gradient(90deg, ${stops})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" };
  }
  return c.color ? { color: c.color } : undefined;
}
const animatedUrl = (url: string) => url.replace(/\.png(\?|$)/, ".gif$1");
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : null);

type Kind = "ban" | "kick" | "timeout";
const ACTION: Record<Kind, { can: "canBan" | "canKick" | "canTimeout"; perm: string; verb: string }> = {
  ban: { can: "canBan", perm: "Ban Members", verb: "ban" },
  kick: { can: "canKick", perm: "Kick Members", verb: "kick" },
  timeout: { can: "canTimeout", perm: "Timeout Members", verb: "time out" },
};
/** Why rival would refuse this, or null when it can go ahead. rival checks all of it again. */
function blockOf(kind: Kind, m: ListMember, data: MemberListData, admin = false): string | null {
  const { can, perm, verb } = ACTION[kind];
  if (!data.viewer[can]) return `You need the ${perm} permission to ${verb} people.`;
  if (m.id === data.viewer.id) return `You can't ${verb} yourself.`;
  if (m.owner) return `Nobody can ${verb} the server owner.`;
  if (m.id === data.bot.id) return `rival can't ${verb} itself.`;
  if (!data.bot[can]) return `rival needs the ${perm} permission.`;
  if (m.top >= data.bot.top) return "rival's role isn't above theirs. Drag it higher in Server Settings → Roles.";
  if (!data.viewer.owner && m.top >= data.viewer.top) return "Their highest role is equal to or above yours.";
  if (kind === "timeout" && admin) return "They have Administrator, and Discord doesn't let anyone time out an admin.";
  return null;
}

function Avatar({ m, hover, className }: { m: Pick<ListMember, "avatar" | "animated" | "status" | "mobile">; hover?: boolean; className: string }) {
  const [broken, setBroken] = useState(false);
  const src = broken ? "https://cdn.discordapp.com/embed/avatars/0.png" : hover && m.animated ? animatedUrl(m.avatar) : m.avatar;
  return (
    <span className={className}>
      <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} />
      <i className="dc-dot" data-s={m.status} data-mobile={m.mobile || undefined} aria-label={m.mobile ? `${STATUS_LABEL[m.status]} on their phone` : STATUS_LABEL[m.status]} role="img" />
    </span>
  );
}
function RoleIcon({ icon }: { icon: ListMember["roleIcon"] }) {
  if (!icon) return null;
  return icon.url ? <img className="dc-mem-ricon" src={icon.url} alt="" title={icon.name} /> : icon.emoji ? <span className="dc-mem-ricon" title={icon.name}>{icon.emoji}</span> : null;
}
function ActivityLine({ a, className }: { a: Activity; className: string }) {
  if (!a || (!a.text && !a.emoji)) return null;
  return (
    <span className={className}>
      {a.emoji && (a.emoji.url ? <img src={a.emoji.url} alt={a.emoji.name ?? ""} /> : <span aria-hidden>{a.emoji.name}</span>)}
      {a.text && <span className="dc-mem-act-text">{a.text}</span>}
    </span>
  );
}

function Row({ m, active, onPick }: { m: ListMember; active: boolean; onPick: () => void }) {
  const [hover, setHover] = useState(false);
  return (
    <button type="button" className="dc-member dc-mem-row" data-active={active || undefined} data-off={m.status === "offline" || undefined}
      aria-expanded={active} onClick={onPick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <Avatar m={m} hover={hover || active} className="dc-mav" />
      <span className="dc-member-text">
        <span className="dc-member-name">
          <span className="dc-mem-name" style={nameStyle(m)}>{m.name}</span>
          <RoleIcon icon={m.roleIcon} />
          {m.owner && <Crown className="dc-mem-crown" aria-label="Server owner" />}
          {m.timedOut && <Clock className="dc-mem-muted" aria-label="Timed out" />}
          {m.bot && <span className="dc-app-tag">APP</span>}
        </span>
        <ActivityLine a={m.activity} className="dc-member-sub dc-mem-act" />
      </span>
    </button>
  );
}

/** Seconds as Discord's activity clock writes them: 4:05, or 1:45:51 past an hour. */
function clock(ms: number) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
}
/** The time now, once a second, only while something on the card is counting. */
function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [on]);
  return now;
}
const ACTIVITY: Record<number, { verb: string; icon: LucideIcon }> = {
  0: { verb: "Playing", icon: Gamepad2 }, 1: { verb: "Streaming", icon: Radio }, 2: { verb: "Listening to", icon: Music },
  3: { verb: "Watching", icon: Tv }, 5: { verb: "Competing in", icon: Trophy },
};
/** One activity the way a Discord profile shows it: what, the picture with the app's small icon, and a clock or a bar. */
function ActivityCard({ a, now }: { a: CardActivity; now: number }) {
  const kind = ACTIVITY[a.type] ?? ACTIVITY[0]!;
  const Icon = kind.icon;
  const [broken, setBroken] = useState(false);
  const title = a.details ?? a.name;
  const bar = a.start && a.end && a.end > a.start ? { played: Math.min(now, a.end) - a.start, total: a.end - a.start } : null;
  return (
    <div className="dc-mc-actcard">
      <p className="dc-mc-act-h">{kind.verb} {a.name}</p>
      <div className="dc-mc-act-row">
        <span className="dc-mc-act-art" title={a.imageText ?? undefined}>
          {a.image && !broken ? <img src={a.image} alt="" onError={() => setBroken(true)} /> : <span className="dc-mc-act-blank"><Icon /></span>}
          {a.small && <img className="dc-mc-act-small" src={a.small} alt="" />}
        </span>
        <span className="dc-mc-act-text">
          <span className="dc-mc-act-title">{title}</span>
          {a.state && <span className="dc-mc-act-state">{a.type === 2 && a.name === "Spotify" ? `by ${a.state.split("; ").join(", ")}` : a.state}</span>}
          {bar ? (
            <span className="dc-mc-act-bar"><i style={{ width: `${Math.min(100, (bar.played / bar.total) * 100)}%` }} /><b>{clock(bar.played)}</b><b>{clock(bar.total)}</b></span>
          ) : a.start ? (
            <span className="dc-mc-act-clock"><Icon />{clock(now - a.start)}</span>
          ) : null}
        </span>
      </div>
    </div>
  );
}

/**
 * One member's card, laid out like Discord's own profile: banner, picture with the custom status beside
 * it, names, badges, mutual servers, what they are doing, when they joined, roles, and moderator actions.
 * What the list knows shows straight away; the rest comes from rival when the card opens.
 */
function MemberCard({ guild, m, data, onClose }: { guild: DashGuild; m: ListMember; data: MemberListData; onClose: () => void }) {
  const guildId = guild.id;
  const box = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const card = useQuery({ queryKey: ["membercard", guildId, m.id], queryFn: () => botApi<MemberCardData>(`guilds/${guildId}/memberlist/${m.id}`), staleTime: 60_000, retry: 1 });
  const [mode, setMode] = useState<Kind | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [wipe, setWipe] = useState(0);
  const [length, setLength] = useState(600);
  const [picking, setPicking] = useState(false);
  const [find, setFind] = useState("");
  const [showMutual, setShowMutual] = useState(false);
  const d = card.data;
  const shownActs = (d?.activities ?? []).filter((a) => a.type !== 4);
  const custom = d?.activities.find((a) => a.type === 4 && (a.state || a.emoji)) ?? null;
  const now = useNow(shownActs.some((a) => a.start));
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["membercard", guildId, m.id] });
    void queryClient.invalidateQueries({ queryKey: ["memberlist", guildId] });
  };
  /** Every action on this member goes to the same place: POST memberlist/:user/<action>. */
  const act = useMutation({
    mutationFn: ({ action, body }: { action: Kind | "untimeout"; body?: Record<string, unknown> }) =>
      botApi<{ ok: boolean; caseNumber?: number | null; until?: string }>(`guilds/${guildId}/memberlist/${m.id}/${action}`, { method: "POST", body: body ?? {} }),
    onSuccess: (out, { action }) => {
      const caseNo = out.caseNumber ? ` Case #${out.caseNumber}.` : "";
      if (action === "ban" || action === "kick") {
        toast.success(`${m.name} is ${action === "ban" ? "banned" : "kicked"}.${caseNo}`);
        void queryClient.invalidateQueries({ queryKey: ["memberlist", guildId] });
        onClose();
        return;
      }
      toast.success(action === "timeout" ? `${m.name} is timed out until ${out.until ? new Date(out.until).toLocaleString() : "later"}.${caseNo}` : `${m.name} can talk again.`);
      setMode(null);
      setReason("");
      refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const roles = useMutation({
    mutationFn: (change: { add?: string[]; remove?: string[] }) => botApi<{ ok: boolean }>(`guilds/${guildId}/memberlist/${m.id}/roles`, { method: "POST", body: change }),
    onSuccess: (_out, change) => {
      const role = [...(d?.roles ?? []), ...(d?.assignable ?? [])].find((r) => r.id === (change.add?.[0] ?? change.remove?.[0]));
      toast.success(change.add ? `Gave ${m.name} ${role?.name ?? "the role"}.` : `Took ${role?.name ?? "the role"} from ${m.name}.`);
      setPicking(false);
      setFind("");
      refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });
  useEffect(() => {
    const away = (event: MouseEvent) => { if (!box.current?.contains(event.target as Node) && !(event.target as Element).closest?.(".dc-mem-row")) onClose(); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("mousedown", away);
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("mousedown", away); window.removeEventListener("keydown", escape); };
  }, [onClose]);
  const banner = d?.banner ? (d.bannerAnimated ? animatedUrl(d.banner) : d.banner) : null;
  const timedOut = d ? Boolean(d.timedOutUntil) : m.timedOut;
  const blocked = (kind: Kind) => blockOf(kind, m, data, d?.admin ?? false);
  const moderates = data.viewer.canBan || data.viewer.canKick || data.viewer.canTimeout;
  const mayRoles = Boolean(d && (d.assignable.length > 0 || d.roles.some((r) => r.editable)));
  const press = (kind: Kind) => {
    const no = blocked(kind);
    if (no) return setWhy(no);
    setWhy(null);
    if (kind === "timeout" && timedOut) return act.mutate({ action: "untimeout" });
    setReason("");
    setMode(kind);
  };
  const row = (kind: Kind, label: string, icon: ReactNode) => (
    <button type="button" className={cn("dc-mc-modrow", kind !== "timeout" && "dc-mc-modrow-red")} data-blocked={blocked(kind) ? "" : undefined}
      aria-disabled={Boolean(blocked(kind))} disabled={act.isPending} onClick={() => press(kind)}>{icon}<span>{label}</span></button>
  );
  const shown = (d?.assignable ?? []).filter((r) => r.name.toLowerCase().includes(find.trim().toLowerCase()));
  const serverIcon = guild.icon?.startsWith("http") ? guild.icon : guildIcon(guild.id, guild.icon ?? null, 64);
  const big = { ...m, avatar: m.avatar.replace(/size=\d+/, "size=256") };
  const mutual = d?.mutualServers ?? [];
  return (
    <div ref={box} className="dc-card dc-mc no-scrollbar" role="dialog" aria-label={`${m.name}'s profile`}>
      <div className="dc-card-banner dc-mc-banner" style={banner ? { backgroundImage: `url(${banner})` } : d?.accent ? { background: d.accent } : undefined} />
      <button type="button" className="dc-card-x" aria-label="Close the profile" onClick={onClose}><X /></button>
      <div className="dc-mc-top">
        <Avatar m={big} hover className="dc-mc-av" />
        {custom && (
          <span className="dc-mc-bubble" title="Custom status">
            {custom.emoji && (custom.emoji.id ? <img src={`https://cdn.discordapp.com/emojis/${custom.emoji.id}.${custom.emoji.animated ? "gif" : "png"}?size=48`} alt={custom.emoji.name ?? ""} /> : <span aria-hidden>{custom.emoji.name}</span>)}
            {custom.state && <span className="dc-mc-bubble-text">{custom.state}</span>}
          </span>
        )}
      </div>
      <div className="dc-card-body">
        <p className="dc-card-name dc-mc-name">
          <span style={nameStyle(m)}>{m.name}</span>
          {m.bot && <span className="dc-app-tag">APP</span>}
          {m.owner && <Crown className="dc-mem-crown" aria-label="Server owner" />}
        </p>
        <p className="dc-mc-userline">
          <span className="dc-mc-user">{m.username}</span>
          {d ? d.badges.length > 0 && (
            <span className="dc-mc-badges" role="list" aria-label="Badges">
              {d.badges.map((b) => <img key={b.key} role="listitem" src={badgeUrl(b.key)} alt={b.label} title={b.label} />)}
            </span>
          ) : <span className="dc-mem-skel w-16" />}
          {m.mobile && <Smartphone className="dc-mc-phone" aria-label="On their phone" />}
        </p>
        {mutual.length > 0 && (
          <button type="button" className="dc-mc-mutual" aria-expanded={showMutual} title="Servers you manage with rival that they're in too" onClick={() => setShowMutual(!showMutual)}>
            <span className="dc-mc-stack" aria-hidden>
              {mutual.slice(0, 3).map((g) => g.icon ? <img key={g.id} src={g.icon} alt="" /> : <i key={g.id}>{g.name.slice(0, 1)}</i>)}
            </span>
            {mutual.length} Mutual Server{mutual.length === 1 ? "" : "s"}
          </button>
        )}
        {showMutual && (
          <div className="dc-mc-mlist">
            {mutual.map((g) => (
              <span key={g.id} className="dc-mc-mrow">
                {g.icon ? <img src={g.icon} alt="" /> : <i>{g.name.slice(0, 1)}</i>}
                <span>{g.name}</span>
                {g.members != null && <b>{g.members.toLocaleString()}</b>}
              </span>
            ))}
          </div>
        )}
        <div className="dc-mc-btns">
          <a href={`https://discord.com/users/${m.id}`} target="_blank" rel="noreferrer" className="dc-mc-bigbtn"><DiscordIcon className="size-4" /> Open in Discord</a>
          <button type="button" className="dc-mc-bigbtn" onClick={() => { void navigator.clipboard?.writeText(m.id).then(() => toast.success("ID copied.")); }}><Copy /> Copy ID</button>
        </div>
        {timedOut && <p className="dc-mc-timed"><Clock /> Timed out{d?.timedOutUntil ? ` until ${new Date(d.timedOutUntil).toLocaleString()}` : ""}</p>}
        {card.isError && <p className="dc-mc-note">{(card.error as Error).message} <button type="button" className="dc-mc-retry" onClick={() => void card.refetch()}>Try again</button></p>}
        {shownActs.map((a, i) => <ActivityCard key={`${a.type}-${a.name}-${i}`} a={a} now={now} />)}

        <p className="dc-mc-h">Member Since</p>
        <p className="dc-mc-dates">
          {d ? (
            <>
              <span title="Joined Discord"><DiscordIcon className="dc-mc-dico" />{day(d.createdAt) ?? "?"}</span>
              <span aria-hidden className="dc-mc-dot">•</span>
              <span title={`Joined ${guild.name}`}>{serverIcon ? <img src={serverIcon} alt="" className="dc-mc-sico" /> : null}{day(d.joinedAt) ?? "Unknown"}</span>
            </>
          ) : <span className="dc-mem-skel w-36" />}
        </p>
        {d?.boostingSince && <p className="dc-mc-dim">Boosting {guild.name} since {day(d.boostingSince)}</p>}

        <p className="dc-mc-h">{d ? (d.roles.length ? "Roles" : "No Roles") : "Roles"}</p>
        <div className="dc-mc-roles">
          {d ? d.roles.map((r) => (
            <span key={r.id} className="dc-mc-role">
              <RoleDot r={r} />
              {r.name}
              {r.editable && <button type="button" className="dc-mc-role-x" aria-label={`Take ${r.name} away`} disabled={roles.isPending} onClick={() => roles.mutate({ remove: [r.id] })}><X /></button>}
            </span>
          )) : <><span className="dc-mem-skel w-16" /><span className="dc-mem-skel w-20" /><span className="dc-mem-skel w-12" /></>}
          {d && d.assignable.length > 0 && (
            <button type="button" className="dc-mc-role dc-mc-add" aria-expanded={picking} aria-label="Give a role" onClick={() => setPicking(!picking)}><Plus /></button>
          )}
        </div>
        {picking && d && (
          <div className="dc-mc-picker">
            <input className="g-input dc-mc-input" value={find} onChange={(event) => setFind(event.target.value)} placeholder="Find a role" aria-label="Find a role" autoFocus />
            <div className="dc-mc-pick-list no-scrollbar" role="listbox" aria-label="Roles you can give">
              {shown.length ? shown.map((r) => (
                <button key={r.id} type="button" role="option" aria-selected={false} className="dc-mc-pick" disabled={roles.isPending} onClick={() => roles.mutate({ add: [r.id] })}>
                  <RoleDot r={r} /><span style={nameStyle(r)}>{r.name}</span>
                </button>
              )) : <p className="dc-mc-dim">No role matches.</p>}
            </div>
          </div>
        )}

        {mode ? (
          <form className="dc-mc-ban" onSubmit={(event) => {
            event.preventDefault();
            act.mutate(mode === "ban" ? { action: "ban", body: { reason, deleteMessageSeconds: wipe } } : mode === "kick" ? { action: "kick", body: { reason } } : { action: "timeout", body: { reason, seconds: length } });
          }}>
            <p className="dc-mc-ban-title">{mode === "ban" ? `Ban ${m.name}?` : mode === "kick" ? `Kick ${m.name}?` : `Time out ${m.name}`}</p>
            <p className="dc-mc-dim">
              {mode === "ban" ? "They'll be removed and can't rejoin until someone unbans them."
                : mode === "kick" ? "They'll be removed, but can rejoin with an invite."
                : "They can still read the server, but can't talk, react or join voice until it ends."}
              {" "}rival DMs them first if your server has that on, and opens a case.
            </p>
            {mode === "timeout" && (
              <>
                <label className="dc-mc-label" htmlFor={`to-len-${m.id}`}>How long</label>
                <select id={`to-len-${m.id}`} className="g-select dc-mc-input" value={length} onChange={(event) => setLength(Number(event.target.value))}>
                  {TIMEOUT_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </>
            )}
            <label className="dc-mc-label" htmlFor={`mod-reason-${m.id}`}>Reason (shown in the audit log)</label>
            <input id={`mod-reason-${m.id}`} className="g-input dc-mc-input" value={reason} maxLength={400} placeholder="Optional" onChange={(event) => setReason(event.target.value)} autoFocus={mode !== "timeout"} />
            {mode === "ban" && (
              <>
                <label className="dc-mc-label" htmlFor={`ban-wipe-${m.id}`}>Delete message history</label>
                <select id={`ban-wipe-${m.id}`} className="g-select dc-mc-input" value={wipe} onChange={(event) => setWipe(Number(event.target.value))}>
                  {DELETE_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </>
            )}
            <div className="dc-card-links">
              <button type="button" className="g-btn g-btn-dark" onClick={() => setMode(null)} disabled={act.isPending}>Cancel</button>
              <button type="submit" className={cn("g-btn", mode === "timeout" ? "g-btn-light" : "dc-mc-danger")} disabled={act.isPending}>
                {mode === "ban" ? <Gavel /> : mode === "kick" ? <UserMinus /> : <Clock />}
                {act.isPending ? "Working…" : mode === "ban" ? "Ban" : mode === "kick" ? "Kick" : "Time out"}
              </button>
            </div>
          </form>
        ) : (moderates || mayRoles) && (
          <>
            <p className="dc-mc-h">Moderator Actions</p>
            <div className="dc-mc-modlist">
              {mayRoles && <button type="button" className="dc-mc-modrow" aria-expanded={picking} onClick={() => { setWhy(null); setPicking(!picking); }}><Settings /><span>Manage roles</span></button>}
              {moderates && row("timeout", timedOut ? "End timeout" : "Timeout", <Clock />)}
              {moderates && row("kick", "Kick", <UserMinus />)}
              {moderates && row("ban", "Ban", <Gavel />)}
            </div>
            {why && <p className="dc-mc-why" role="status">{why}</p>}
          </>
        )}
      </div>
    </div>
  );
}
function RoleDot({ r }: { r: CardRole }) {
  return r.icon ? <img src={r.icon} alt="" /> : r.emoji ? <span aria-hidden>{r.emoji}</span> : <i style={r.color ? { background: r.color2 ? `linear-gradient(135deg, ${r.color}, ${r.color2})` : r.color } : undefined} />;
}

const listQuery = (guildId: string, q: string, limit: number) => ({
  queryKey: ["memberlist", guildId, q, limit],
  queryFn: () => botApi<MemberListData>(`guilds/${guildId}/memberlist?limit=${limit}${q ? `&q=${encodeURIComponent(q)}` : ""}`),
});

/** The person looking, as the member list has them (status, phone, custom status), or null while it is loading or when they are not listed.
 *  It reads the list the member column already keeps and never asks rival for it again. */
export function useOwnPresence(guildId: string, userId: string): Pick<ListMember, "status" | "mobile" | "activity"> | null {
  const { data } = useQuery({ ...listQuery(guildId, "", STEP), enabled: false });
  if (!data) return null;
  for (const group of data.groups) {
    const me = group.members.find((m) => m.id === userId);
    if (me) return me;
  }
  return null;
}

/** The right-hand column on a server's dashboard: that server's members. `head` is the channel you are on, shown above the list on a phone. */
export function ServerMembers({ guild, onBack, head }: { guild: DashGuild; onBack?: () => void; head?: ReactNode }) {
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(STEP);
  const [picked, setPicked] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(() => setQ(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);
  useEffect(() => { setLimit(STEP); setPicked(null); setTyped(""); setFinding(false); }, [guild.id]);
  useEffect(() => { if (finding) field.current?.focus(); }, [finding]);
  const list = useQuery({
    ...listQuery(guild.id, q, limit),
    staleTime: 30_000, refetchInterval: 60_000, refetchIntervalInBackground: false, retry: 1,
    placeholderData: (previous) => previous,
  });
  const data = list.data;
  const everyone = data?.groups.flatMap((g) => g.members) ?? [];
  const open = everyone.find((m) => m.id === picked);
  const count = data && <span className="dc-mem-count"><i className="dc-dot dc-dot-inline" data-s="online" />{data.online.toLocaleString()} online · {data.total.toLocaleString()}</span>;
  return (
    <div className="dc-team dc-mem" data-find={finding || typed ? "" : undefined}>
      <div className="dc-team-scroll no-scrollbar">
        <div className="dc-team-top">
          {onBack && <button type="button" className="g-icon-btn dc-team-back shrink-0" aria-label="Back to the page" onClick={onBack}><ArrowLeft /></button>}
          <p className="dc-team-title dc-mem-title"><span>Members</span>{count}</p>
          <button type="button" className="g-icon-btn dc-mem-findbtn shrink-0" aria-label="Search members" aria-pressed={finding} onClick={() => { if (finding) setTyped(""); setFinding(!finding); }}><Search /></button>
        </div>
        {head}
        <div className="dc-mem-tabs"><b>Members</b>{count}</div>
        <label className="dc-mem-find">
          <Search aria-hidden />
          <input ref={field} value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="Search members" aria-label="Search members" maxLength={64} />
          {typed && <button type="button" aria-label="Clear the search" onClick={() => setTyped("")}><X /></button>}
        </label>
        {list.isError && !data ? (
          <div className="dc-mem-empty">
            <p>{(list.error as Error).message}</p>
            <button type="button" className="g-btn g-btn-dark" onClick={() => void list.refetch()}><RefreshCw /> Try again</button>
          </div>
        ) : !data ? (
          <div aria-busy="true" aria-label="Loading members">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="dc-mem-skel-row"><span className="dc-mem-skel dc-mem-skel-av" /><span className="dc-mem-skel" style={{ width: `${45 + ((i * 37) % 40)}%` }} /></div>
            ))}
          </div>
        ) : (
          <>
            {data.stale && <p className="dc-mem-note">Discord asked rival to wait, so this list is from a minute or two ago.</p>}
            {data.partial && <p className="dc-mem-note">Discord only sent part of the list this time.</p>}
            {data.groups.length === 0 && <p className="dc-mem-note">{q ? `Nobody matches "${q}".` : "Nobody here yet."}</p>}
            {data.groups.map((group) => (
              <div key={group.id} role="group" aria-label={group.name}>
                <p className="dc-team-role dc-mem-group">
                  {group.icon ? <img src={group.icon} alt="" /> : group.emoji ? <span aria-hidden>{group.emoji}</span> : null}
                  <span>{group.name}</span> — {group.count.toLocaleString()}
                </p>
                {/* a card on a phone; on a wide screen the rows sit straight in the column */}
                {group.members.length > 0 && (
                  <div className="dc-mem-card">
                    {group.members.map((m) => <Row key={m.id} m={m} active={m.id === picked} onPick={() => setPicked(m.id === picked ? null : m.id)} />)}
                  </div>
                )}
                {group.hidden > 0 && (group.id === "offline" && !data.showOffline && !q ? (
                  <p className="dc-mem-note">Like Discord, offline members are only listed in servers of 1,000 or fewer. Search to find someone.</p>
                ) : group.id === "results" ? (
                  <p className="dc-mem-note">{group.hidden.toLocaleString()} more match. Type more of the name.</p>
                ) : (
                  <button type="button" className="dc-mem-more" disabled={list.isFetching} onClick={() => setLimit((n) => Math.min(n + STEP, 2000))}>
                    {limit >= 2000 ? `${group.hidden.toLocaleString()} more. Search to find them.` : `Show ${Math.min(group.hidden, STEP).toLocaleString()} more`}
                  </button>
                ))}
              </div>
            ))}
          </>
        )}
      </div>
      {open && data && <div className="dc-sheet-scrim" aria-hidden />}
      {open && data && <MemberCard key={open.id} guild={guild} m={open} data={data} onClose={() => setPicked(null)} />}
    </div>
  );
}
