import { PREMIUM_ON } from "@/lib/premium-switch";
/**
 * Dashboard pages that are lists rather than one settings card: cases, logging, tickets, hardbans,
 * fake permissions, invite rewards, leaderboards, reaction roles, sticky messages, autoresponders,
 * giveaways, feeds, counters, per-command rules, and leveling's rewards and leaderboard.
 * Every list comes from the bot's own API; nothing is invented when a list is empty.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FolderOpen, Gauge, Gift, Hash, MailOpen, MessageSquareText, Pin, Plus, Rss, Search,
  Smile, Terminal, Ticket, Trash2, Trophy, UserX, KeyRound, Award, Pencil,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { botApi } from "@/lib/bot-api";
import { Empty, Panel, Row, SectionLabel, Seg, Toggle } from "@/components/g";
import { ChannelSelect, ChannelTag, Loading, NumberField, PageHead, Problem, RoleSelect, SaveFoot, roleName, useBotGuild, type BotGuild } from "./kit";
import { cn } from "@/lib/utils";
import { GiveawayMessage, GiveawayWinnerForm } from "./giveaway-design";
import { TicketPanelEditor, type FullPanel } from "./ticket-panel";

type Person = { name: string; avatar: string | null };

function useList<T>(guildId: string, sub: string, query = "") {
  const queryClient = useQueryClient();
  const key = ["list", guildId, sub, query];
  const request = useQuery({ queryKey: key, queryFn: () => botApi<T>(`guilds/${guildId}/${sub}${query}`), retry: false });
  const act = useMutation({
    mutationFn: ({ method, body, path }: { method: string; body?: unknown; path?: string }) => botApi<T>(`guilds/${guildId}/${path ?? sub}`, { method, body }),
    onSuccess: (data, vars) => {
      if (!vars.path) queryClient.setQueryData(key, data);
      else void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (error: Error) => toast.error(error.message),
  });
  return { request, act };
}

const ago = (d: string | Date | null | undefined) => {
  if (!d) return "";
  const t = new Date(d).getTime();
  const s = Math.round((Date.now() - t) / 1000);
  const abs = Math.abs(s);
  const [n, unit] = abs < 60 ? [abs, "s"] : abs < 3600 ? [Math.round(abs / 60), "m"] : abs < 86400 ? [Math.round(abs / 3600), "h"] : [Math.round(abs / 86400), "d"];
  return s >= 0 ? `${n}${unit} ago` : `in ${n}${unit}`;
};

function Avatar({ p }: { p?: Person | null }) {
  return p?.avatar ? <img src={p.avatar} alt="" className="g-avatar" /> : <span className="g-avatar grid place-items-center text-[12px] text-[#8d8d93]">{(p?.name ?? "?").slice(0, 1).toUpperCase()}</span>;
}

/** Shown under lists the bot creates from Discord rather than from here. */
function MadeInDiscord({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-[14px] font-light text-[#67676b]">{children}</p>;
}

function ListHead({ title, count, action }: { title: string; count?: string | number; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3"><h2 className="font-display text-[19px] font-bold tracking-[-0.02em]">{title}</h2>{count !== undefined && <span className="g-count">{count}</span>}</div>
      {action}
    </div>
  );
}

const IconBtn = ({ label, onClick, children, disabled }: { label: string; onClick: () => void; children: ReactNode; disabled?: boolean }) => (
  <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="g-icon-btn shrink-0 disabled:opacity-40">{children}</button>
);

/* ---------------------------------------------------------------- mod cases */

type Case = { number: number; kind: string; target: { id: string; name: string; avatar: string | null }; moderator: Person; reason: string | null; active: boolean; createdAt: string; expiresAt: string | null };

export function CasesPage({ id }: { id: string }) {
  const { request } = useList<{ items: Case[]; kinds: Record<string, number> }>(id, "cases");
  const [kind, setKind] = useState("all");
  const data = request.data;
  const kinds = Object.entries(data?.kinds ?? {}).sort((a, b) => b[1] - a[1]);
  const items = (data?.items ?? []).filter((c) => kind === "all" || c.kind === kind);
  return (
    <div>
      <PageHead title="Mod cases" desc="Every warning, timeout, kick and ban rival handled here, newest first." />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          {kinds.length > 0 && <Seg className="mb-5" label="Case type" value={kind} onChange={setKind} items={[{ id: "all", label: "All", count: data!.items.length }, ...kinds.map(([k, n]) => ({ id: k, label: k[0]!.toUpperCase() + k.slice(1), count: n }))]} />}
          <Panel>
            {items.length ? items.map((c) => (
              <div key={c.number} className="g-list-item">
                <Avatar p={c.target} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[15px]"><span className="g-mono text-[13px] text-[#8d8d93]">#{c.number}</span><span className="g-tag !h-[22px]">{c.kind}</span><span className="truncate font-medium">{c.target.name}</span></div>
                  <div className="mt-1 truncate text-[14px] font-light text-[#8d8d93]">{c.reason || "No reason given"} · by {c.moderator?.name ?? "someone"} · {ago(c.createdAt)}</div>
                </div>
                {c.active && c.expiresAt && <span className="hidden text-[13px] text-[#8d8d93] sm:block">ends {ago(c.expiresAt)}</span>}
              </div>
            )) : <Empty icon={FolderOpen} title="No cases yet" text="When rival warns, times out, kicks or bans someone, the case shows up here." />}
          </Panel>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ logging */

const LOG_INFO: Record<string, string> = {
  messages: "Edited and deleted messages", images: "Deleted images and files", members: "Joins and leaves", moderation: "Bans, kicks, timeouts and warns",
  roles: "Roles made, changed or given", channels: "Channels made, changed or deleted", voice: "Joining, leaving and moving voice", invites: "Invites made and used",
  server: "Server settings", emojis: "Emoji and stickers", threads: "Threads", webhooks: "Webhooks", boosts: "Boosts", automod: "What auto moderation caught",
  bots: "Bots added", nicknames: "Nickname changes", avatars: "Avatar changes", reactions: "Reactions removed",
};

export function LoggingPage({ id }: { id: string }) {
  const guild = useBotGuild(id);
  const queryClient = useQueryClient();
  const request = useQuery({ queryKey: ["logging", id], queryFn: () => botApi<{ channels: Record<string, string>; settings: { ignoreBots: boolean; mirrorAttachments: boolean } }>(`guilds/${id}/logging`), retry: false });
  const [draft, setDraft] = useState<{ channels: Record<string, string | null>; settings: { ignoreBots: boolean; mirrorAttachments: boolean } } | null>(null);
  useEffect(() => { if (request.data) setDraft({ channels: { ...request.data.channels }, settings: { ...request.data.settings } }); }, [request.data]);
  const save = useMutation({
    mutationFn: () => {
      const before = request.data!.channels;
      const cats = new Set([...Object.keys(before), ...Object.keys(draft!.channels)]);
      const channels = Object.fromEntries([...cats].filter((c) => (before[c] ?? null) !== (draft!.channels[c] ?? null)).map((c) => [c, draft!.channels[c] ?? null]));
      return botApi(`guilds/${id}/logging`, { method: "PUT", body: { channels, settings: draft!.settings } });
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["logging", id] }); toast.success("Saved. Logging is live."); },
    onError: (e: Error) => toast.error(e.message),
  });
  const cats = guild.data?.logCategories ?? Object.keys(LOG_INFO);
  const dirty = Boolean(request.data && draft) && JSON.stringify({ channels: Object.fromEntries(Object.entries(draft!.channels).filter(([, v]) => v)), settings: draft!.settings }) !== JSON.stringify({ channels: request.data!.channels, settings: request.data!.settings });
  return (
    <div>
      <PageHead title="Logging" desc="Pick a channel for each kind of event. Leave one on None to skip it." />
      {request.isPending || !draft ? (request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : <Loading />) : (
        <>
          <SectionLabel>Options</SectionLabel>
          <Panel>
            <Row title="Skip bots" desc="Don't log what other bots do."><Toggle on={draft.settings.ignoreBots} label="Skip bots" onChange={(v) => setDraft({ ...draft, settings: { ...draft.settings, ignoreBots: v } })} /></Row>
            <Row title="Keep deleted images" desc="Re-upload attachments to the log so they survive deletion."><Toggle on={draft.settings.mirrorAttachments} label="Keep deleted images" onChange={(v) => setDraft({ ...draft, settings: { ...draft.settings, mirrorAttachments: v } })} /></Row>
          </Panel>
          <SectionLabel>Where each event goes</SectionLabel>
          <Panel>
            {cats.map((cat) => (
              <Row key={cat} stack title={cat[0]!.toUpperCase() + cat.slice(1)} desc={LOG_INFO[cat]}>
                <ChannelSelect guild={guild.data} value={draft.channels[cat] ?? null} onChange={(v) => setDraft({ ...draft, channels: { ...draft.channels, [cat]: v } })} />
              </Row>
            ))}
            <SaveFoot dirty={dirty} saving={save.isPending} onDiscard={() => setDraft({ channels: { ...request.data!.channels }, settings: { ...request.data!.settings } })} onSave={() => save.mutate()} />
          </Panel>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ tickets */

type Panel_ = FullPanel & { categoryId?: string | null };
type OpenTicket = { number: number; channelId: string; topic: string | null; status: string; owner: Person; claimedBy: Person | null; openedAt: string };

export function TicketsPage({ id }: { id: string }) {
  const guild = useBotGuild(id);
  const { request, act } = useList<{ panels: Panel_[]; open: OpenTicket[]; counts: Record<string, number> }>(id, "tickets");
  const [view, setView] = useState<"open" | "panels">("open");
  const [channel, setChannel] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const data = request.data;
  const open = editing != null ? data?.panels.find((p) => p.id === editing) : undefined;
  if (open) {
    return (
      <div>
        <PageHead title="Edit ticket panel" desc="Title, text, the button's emoji, words and colour, topics, pictures and links, with the panel drawn as it will look." />
        <TicketPanelEditor guildId={id} panel={open} onClose={() => setEditing(null)} />
      </div>
    );
  }
  return (
    <div>
      <PageHead title="Tickets" desc="Private support channels people open from a panel." />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          <div className="mb-6 grid grid-cols-3 gap-3">
            {[["Open", data!.counts["open"] ?? 0], ["Claimed", data!.counts["claimed"] ?? 0], ["Closed", data!.counts["closed"] ?? 0]].map(([l, n]) => (
              <div key={l} className="g-stat"><div className="g-stat-label">{l}</div><div className="g-stat-value">{Number(n).toLocaleString()}</div></div>
            ))}
          </div>
          <Seg className="mb-5" label="Tickets" value={view} onChange={setView} items={[{ id: "open", label: "Open tickets", count: data!.open.length }, { id: "panels", label: "Panels", count: data!.panels.length }]} />
          {view === "open" ? (
            <Panel>
              {data!.open.length ? data!.open.map((t) => (
                <div key={t.number} className="g-list-item">
                  <Avatar p={t.owner} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[15px]"><span className="g-mono text-[13px] text-[#8d8d93]">#{t.number}</span><span className="truncate font-medium">{t.topic || t.owner?.name}</span></div>
                    <div className="mt-1 text-[14px] font-light text-[#8d8d93]">{t.claimedBy ? `Claimed by ${t.claimedBy.name}` : "Waiting for staff"} · opened {ago(t.openedAt)}</div>
                  </div>
                  <ChannelTag guild={guild.data} id={t.channelId} />
                </div>
              )) : <Empty icon={Ticket} title="No open tickets" text="Tickets people open from a panel show up here until they're closed." />}
            </Panel>
          ) : (
            <>
              <Panel>
                {data!.panels.length ? data!.panels.map((p) => (
                  <div key={p.id} className="g-list-item">
                    <span className="g-tile g-tile-sm g-tile-mute"><Ticket /></span>
                    <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-medium">{p.title}</div><div className="mt-1 text-[14px] font-light text-[#8d8d93]"><ChannelTag guild={guild.data} id={p.channelId} /> · {p.options?.length ?? 1} option{(p.options?.length ?? 1) === 1 ? "" : "s"}</div></div>
                    <button type="button" className="g-btn g-btn-dark g-btn-sm" onClick={() => setEditing(p.id)}><Pencil /> Edit</button>
                    <IconBtn label="Delete panel" onClick={() => act.mutate({ method: "DELETE", path: `tickets/panels/${p.id}` })}><Trash2 /></IconBtn>
                  </div>
                )) : <Empty icon={Ticket} title="No ticket panels" text="Post one below and people can open tickets from it." />}
              </Panel>
              <SectionLabel>Post a new panel</SectionLabel>
              <Panel>
                <Row stack title="Channel" desc="rival posts the panel there and makes a tickets category if needed."><ChannelSelect guild={guild.data} value={channel} onChange={setChannel} none="Pick a channel" /></Row>
                <div className="g-foot"><span className="g-foot-note">Then press Edit on it to change its text, button and topics.</span><button type="button" className="g-btn g-btn-light" disabled={!channel || act.isPending} onClick={() => act.mutate({ method: "POST", path: "tickets/panels", body: { channelId: channel } })}><Plus /> Post panel</button></div>
              </Panel>
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- hardbans */

type Hardban = { userId: string; user: Person; moderator: Person; reason: string | null; createdAt: string };

export function HardbansPage({ id }: { id: string }) {
  const { request, act } = useList<{ items: Hardban[] }>(id, "hardbans");
  const [userId, setUserId] = useState("");
  const [reason, setReason] = useState("");
  return (
    <div>
      <PageHead title="Hardbans" desc="Bans that stick: if anyone unbans them, rival bans them again." />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          <ListHead title="Hardbanned" count={request.data.items.length} />
          <Panel>
            {request.data.items.length ? request.data.items.map((h) => (
              <div key={h.userId} className="g-list-item">
                <Avatar p={h.user} />
                <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-medium">{h.user?.name}</div><div className="mt-1 truncate text-[14px] font-light text-[#8d8d93]">{h.reason || "No reason"} · by {h.moderator?.name} · {ago(h.createdAt)}</div></div>
                <IconBtn label="Lift hardban" onClick={() => act.mutate({ method: "DELETE", body: { userId: h.userId } })}><Trash2 /></IconBtn>
              </div>
            )) : <Empty icon={UserX} title="Nobody is hardbanned" text="Hardban someone below, or with `,hardban` in your server." />}
          </Panel>
          <SectionLabel>Hardban someone</SectionLabel>
          <Panel>
            <Row stack title="User ID" desc="Right-click them in Discord and Copy User ID."><input className="g-input font-mono" inputMode="numeric" value={userId} onChange={(e) => setUserId(e.target.value.trim())} placeholder="123456789012345678" /></Row>
            <Row stack title="Reason"><input className="g-input" maxLength={400} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional" /></Row>
            <div className="g-foot"><span className="g-foot-note">They are banned now and again after any unban.</span><button type="button" className="g-btn g-btn-light" disabled={!/^\d{17,20}$/.test(userId) || act.isPending} onClick={() => act.mutate({ method: "POST", body: { userId, reason } }, { onSuccess: () => { setUserId(""); setReason(""); toast.success("Hardbanned."); } })}><UserX /> Hardban</button></div>
          </Panel>
        </>
      )}
    </div>
  );
}

/* --------------------------------------------------------- fake permissions */

type FakePerms = { map: Record<string, string[]>; canEdit: boolean; permissions: { name: string; label: string; what: string }[] };

export function FakePermsPage({ id }: { id: string }) {
  const guild = useBotGuild(id);
  const { request, act } = useList<FakePerms>(id, "fakeperms");
  const [role, setRole] = useState<string | null>(null);
  const data = request.data;
  const roles = Object.keys(data?.map ?? {});
  const set = (roleId: string, perms: string[]) => {
    const map = { ...data!.map, [roleId]: perms };
    if (!perms.length) delete map[roleId];
    act.mutate({ method: "PUT", body: { map } });
  };
  return (
    <div>
      <PageHead title="Fake permissions" desc="Let a role use rival's moderation commands without giving it the real Discord permission." />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          {!data!.canEdit && <Panel className="mb-5"><p className="p-5 text-[14.5px] font-light text-[#8d8d93]">Only the server owner and real Administrators can change these. You can still look.</p></Panel>}
          {roles.map((r) => (
            <div key={r}>
              <SectionLabel>@{roleName(guild.data, r)}</SectionLabel>
              <Panel>
                {data!.permissions.map((p) => (
                  <Row key={p.name} title={p.label} desc={p.what}><Toggle disabled={!data!.canEdit} on={data!.map[r]!.includes(p.name)} label={p.label} onChange={(on) => set(r, on ? [...data!.map[r]!, p.name] : data!.map[r]!.filter((x) => x !== p.name))} /></Row>
                ))}
              </Panel>
            </div>
          ))}
          {!roles.length && <Panel><Empty icon={KeyRound} title="No fake permissions yet" text="Pick a role below and switch on what it may do." /></Panel>}
          {data!.canEdit && (
            <>
              <SectionLabel>Add a role</SectionLabel>
              <Panel>
                <Row stack title="Role"><RoleSelect guild={guild.data} value={role} onChange={setRole} none="Pick a role" /></Row>
                <div className="g-foot"><span className="g-foot-note">Then switch on its permissions.</span><button type="button" className="g-btn g-btn-light" disabled={!role || roles.includes(role ?? "")} onClick={() => { if (role && data!.permissions[0]) set(role, [data!.permissions[0].name]); setRole(null); }}><Plus /> Add role</button></div>
              </Panel>
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------- invite / level rewards */

export function InviteRewardsPage({ id }: { id: string }) {
  const guild = useBotGuild(id);
  const { request, act } = useList<{ items: { id: number; threshold: number; roleId: string }[] }>(id, "inviterewards");
  const [n, setN] = useState<number | null>(5);
  const [role, setRole] = useState<string | null>(null);
  return (
    <div>
      <PageHead title="Invite rewards" desc="Give a role to members once they've brought in enough people. Fake accounts and people who leave don't count." />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          <ListHead title="Rewards" count={request.data.items.length} />
          <Panel>
            {request.data.items.length ? request.data.items.map((r) => (
              <div key={r.id} className="g-list-item">
                <span className="g-tile g-tile-sm g-tile-mute"><MailOpen /></span>
                <div className="min-w-0 flex-1 text-[15px]"><b className="font-medium">{r.threshold.toLocaleString()} invites</b> <span className="font-light text-[#8d8d93]">→ @{roleName(guild.data, r.roleId)}</span></div>
                <IconBtn label="Remove reward" onClick={() => act.mutate({ method: "DELETE", body: { id: r.id } })}><Trash2 /></IconBtn>
              </div>
            )) : <Empty icon={MailOpen} title="No invite rewards" text="Add one below." />}
          </Panel>
          <SectionLabel>Add a reward</SectionLabel>
          <Panel>
            <Row title="Invites needed"><NumberField value={n} onChange={setN} unit="invites" /></Row>
            <Row stack title="Role"><RoleSelect guild={guild.data} value={role} onChange={setRole} none="Pick a role" /></Row>
            <div className="g-foot"><span className="g-foot-note" /><button type="button" className="g-btn g-btn-light" disabled={!n || !role || act.isPending} onClick={() => act.mutate({ method: "POST", body: { threshold: n, roleId: role } }, { onSuccess: () => setRole(null) })}><Plus /> Add reward</button></div>
          </Panel>
        </>
      )}
    </div>
  );
}

export function LevelRewards({ guildId, guild }: { guildId: string; guild?: BotGuild | undefined }) {
  const { request, act } = useList<{ items: { level: number; roleId: string }[] }>(guildId, "levelroles");
  const [level, setLevel] = useState<number | null>(10);
  const [role, setRole] = useState<string | null>(null);
  if (request.isPending) return <Loading />;
  if (request.error) return <Problem error={request.error} onRetry={() => void request.refetch()} />;
  return (
    <div>
      <Panel>
        {request.data.items.length ? request.data.items.map((r) => (
          <div key={`${r.level}-${r.roleId}`} className="g-list-item">
            <span className="g-tile g-tile-sm g-tile-mute"><Award /></span>
            <div className="min-w-0 flex-1 text-[15px]"><b className="font-medium">Level {r.level}</b> <span className="font-light text-[#8d8d93]">→ @{roleName(guild, r.roleId)}</span></div>
            <IconBtn label="Remove reward" onClick={() => act.mutate({ method: "DELETE", body: { level: r.level, roleId: r.roleId } })}><Trash2 /></IconBtn>
          </div>
        )) : <Empty icon={Award} title="No reward roles" text="Give members a role when they reach a level." />}
      </Panel>
      <SectionLabel>Add a reward</SectionLabel>
      <Panel>
        <Row title="Level"><NumberField value={level} onChange={setLevel} unit="level" /></Row>
        <Row stack title="Role"><RoleSelect guild={guild} value={role} onChange={setRole} none="Pick a role" /></Row>
        <div className="g-foot"><span className="g-foot-note" /><button type="button" className="g-btn g-btn-light" disabled={!level || !role || act.isPending} onClick={() => act.mutate({ method: "POST", body: { level, roleId: role } }, { onSuccess: () => setRole(null) })}><Plus /> Add reward</button></div>
      </Panel>
    </div>
  );
}

type Ranked = { id: string; name: string; avatar: string | null };
function Board({ rows, value, empty }: { rows: (Ranked & { value: ReactNode; sub?: ReactNode })[]; value: string; empty: ReactNode }) {
  return (
    <Panel>
      {rows.length ? rows.map((m, i) => (
        <div key={m.id} className="g-list-item">
          <span className={cn("w-6 shrink-0 text-center font-display text-[15px] font-bold", i < 3 ? "text-[#ececee]" : "text-[#67676b]")}>{i + 1}</span>
          <Avatar p={m} />
          <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-medium">{m.name}</div>{m.sub && <div className="text-[13.5px] font-light text-[#8d8d93]">{m.sub}</div>}</div>
          <div className="text-right text-[15px] tabular-nums">{m.value}<span className="ml-1 text-[13px] font-light text-[#8d8d93]">{value}</span></div>
        </div>
      )) : empty}
    </Panel>
  );
}

export function XpBoard({ guildId }: { guildId: string }) {
  const { request } = useList<{ members: (Ranked & { xp: number; level: number })[] }>(guildId, "leaderboard");
  if (request.isPending) return <Loading />;
  if (request.error) return <Problem error={request.error} onRetry={() => void request.refetch()} />;
  return <Board value="XP" rows={request.data.members.map((m) => ({ ...m, value: m.xp.toLocaleString(), sub: `Level ${m.level}` }))} empty={<Empty icon={Trophy} title="Nobody has XP yet" text="Turn leveling on and people start earning as they chat." />} />;
}

export function LeaderboardsPage({ id }: { id: string }) {
  const [view, setView] = useState<"levels" | "economy" | "counting">("levels");
  const { request } = useList<{ economy: (Ranked & { wallet: number; bank: number; total: number })[]; counting: (Ranked & { counted: number; ruined: number })[] }>(id, "leaderboards");
  return (
    <div>
      <PageHead title="Leaderboards" desc="Who's on top in this server." />
      <Seg className="mb-5" label="Leaderboard" value={view} onChange={setView} items={[{ id: "levels", label: "Levels" }, { id: "economy", label: "Economy" }, { id: "counting", label: "Counting" }]} />
      {view === "levels" ? <XpBoard guildId={id} /> : request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : view === "economy"
        ? <Board value="coins" rows={request.data.economy.map((m) => ({ ...m, value: m.total.toLocaleString(), sub: `${m.wallet.toLocaleString()} in wallet · ${m.bank.toLocaleString()} in bank` }))} empty={<Empty icon={Trophy} title="No economy yet" text="Balances show up once people use the economy commands." />} />
        : <Board value="counted" rows={request.data.counting.map((m) => ({ ...m, value: m.counted.toLocaleString(), sub: m.ruined ? `ruined ${m.ruined}` : undefined }))} empty={<Empty icon={Hash} title="Nobody has counted yet" text="Set a counting channel and this fills up." />} />}
    </div>
  );
}

/* -------------------------------------------------------------- reaction roles */

type ReactionRole = { messageId: string; channelId: string; emoji: string; roleId: string };

export function ReactionRolesPage({ id }: { id: string }) {
  const guild = useBotGuild(id);
  const { request, act } = useList<{ items: ReactionRole[] }>(id, "reactionroles");
  return (
    <div>
      <PageHead title="Reaction roles" desc="People react to a message to get a role, and un-react to lose it." />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          <ListHead title="Reaction roles" count={request.data.items.length} />
          <Panel>
            {request.data.items.length ? request.data.items.map((r) => (
              <div key={`${r.messageId}-${r.emoji}`} className="g-list-item">
                <span className="g-tile g-tile-sm text-[17px]">{/^\d+$/.test(r.emoji) ? "⭐" : r.emoji.replace(/<a?:\w+:\d+>/, "⭐")}</span>
                <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-medium">@{roleName(guild.data, r.roleId)}</div><div className="mt-1 text-[14px] font-light text-[#8d8d93]"><ChannelTag guild={guild.data} id={r.channelId} /> · message {r.messageId.slice(-6)}</div></div>
                <IconBtn label="Remove" onClick={() => act.mutate({ method: "DELETE", body: { messageId: r.messageId, emoji: r.emoji } })}><Trash2 /></IconBtn>
              </div>
            )) : <Empty icon={Smile} title="No reaction roles yet" text="Add them in your server with `,reactionrole add`." />}
          </Panel>
          <MadeInDiscord>New ones are added in Discord with <code className="g-code">,reactionrole add &lt;message&gt; &lt;emoji&gt; &lt;role&gt;</code>; you can remove them here.</MadeInDiscord>
        </>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- sticky */

type Sticky = { channelId: string; content: string | null; title: string | null; enabled: boolean; postCount: number };

export function StickyPage({ id }: { id: string }) {
  const guild = useBotGuild(id);
  const { request, act } = useList<{ items: Sticky[] }>(id, "sticky");
  return (
    <div>
      <PageHead title="Sticky messages" desc="A message rival keeps at the bottom of a channel by reposting it after new messages." />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          <ListHead title="Sticky messages" count={request.data.items.length} />
          <Panel>
            {request.data.items.length ? request.data.items.map((s) => (
              <div key={s.channelId} className="g-list-item">
                <span className="g-tile g-tile-sm g-tile-mute"><Pin /></span>
                <div className="min-w-0 flex-1"><div className="text-[15px] font-medium"><ChannelTag guild={guild.data} id={s.channelId} /></div><div className="mt-1 truncate text-[14px] font-light text-[#8d8d93]">{s.title || s.content || "Embed"} · reposted {s.postCount.toLocaleString()}×</div></div>
                <Toggle on={s.enabled} label="Sticky on" onChange={(enabled) => act.mutate({ method: "PATCH", body: { channelId: s.channelId, enabled } })} />
                <IconBtn label="Delete" onClick={() => act.mutate({ method: "DELETE", body: { channelId: s.channelId } })}><Trash2 /></IconBtn>
              </div>
            )) : <Empty icon={Pin} title="No sticky messages" text="Add one in the channel with `,sticky add <message>`." />}
          </Panel>
          <MadeInDiscord>New sticky messages are made in Discord with <code className="g-code">,sticky add</code>; turn them off or delete them here.</MadeInDiscord>
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------- autoresponders */

type Responder = { id: number; trigger: string; response: string; match: "exact" | "contains" | "starts"; cooldownSeconds: number; uses: number; layout: unknown };

export function AutorespondersPage({ id }: { id: string }) {
  const { request, act } = useList<{ items: Responder[]; max: number; premiumMax: number }>(id, "autoresponders");
  const [form, setForm] = useState<{ id?: number; trigger: string; response: string; match: Responder["match"]; cooldownSeconds: number | null } | null>(null);
  const [q, setQ] = useState("");
  const data = request.data;
  const items = (data?.items ?? []).filter((r) => !q || `${r.trigger} ${r.response}`.toLowerCase().includes(q.toLowerCase()));
  const submit = () => form && act.mutate({ method: "POST", body: { ...form, cooldownSeconds: form.cooldownSeconds ?? 5 } }, { onSuccess: () => { setForm(null); toast.success("Saved."); } });
  return (
    <div>
      <PageHead title="Autoresponders" desc="rival replies on its own when someone says a trigger." />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          <ListHead title="Autoresponders" count={`${data!.items.length}/${data!.max}`} action={!form && <button type="button" className="g-btn g-btn-light" disabled={data!.items.length >= data!.max} onClick={() => setForm({ trigger: "", response: "", match: "contains", cooldownSeconds: 5 })}><Plus /> New autoresponder</button>} />
          {form && (
            <Panel className="mb-5">
              <Row stack title="Trigger" desc="What someone has to say."><input className="g-input" maxLength={100} value={form.trigger} onChange={(e) => setForm({ ...form, trigger: e.target.value })} placeholder="hello" /></Row>
              <Row stack title="Match"><Seg fill label="Match" value={form.match} onChange={(match) => setForm({ ...form, match })} items={[{ id: "contains", label: "Contains" }, { id: "exact", label: "Exact" }, { id: "starts", label: "Starts with" }]} /></Row>
              <Row stack title="Reply"><textarea className="g-area" maxLength={2000} value={form.response} onChange={(e) => setForm({ ...form, response: e.target.value })} placeholder="Hey {user}!" /></Row>
              <Row title="Cooldown" desc="Per channel, so it can't be spammed."><NumberField value={form.cooldownSeconds} onChange={(v) => setForm({ ...form, cooldownSeconds: v })} unit="seconds" /></Row>
              <div className="g-foot"><span className="g-foot-note" /><button type="button" className="g-btn g-btn-dark" onClick={() => setForm(null)}>Cancel</button><button type="button" className="g-btn g-btn-light" disabled={!form.trigger.trim() || !form.response.trim() || act.isPending} onClick={submit}>{form.id ? "Save changes" : "Add"}</button></div>
            </Panel>
          )}
          {data!.items.length > 6 && <label className="g-search mb-4"><Search /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search autoresponders" aria-label="Search autoresponders" /></label>}
          <Panel>
            {items.length ? items.map((r) => (
              <div key={r.id} className="g-list-item">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2"><span className="truncate text-[15px] font-medium">{r.trigger}</span><span className="g-tag !h-[22px] !text-[12px]">{r.match}</span></div>
                  <div className="mt-1 truncate text-[14px] font-light text-[#8d8d93]">{r.response || "Card reply"} · used {r.uses.toLocaleString()}×</div>
                </div>
                <button type="button" className="g-btn g-btn-dark g-btn-sm" onClick={() => setForm({ id: r.id, trigger: r.trigger, response: r.response, match: r.match, cooldownSeconds: r.cooldownSeconds })}>Edit</button>
                <IconBtn label="Delete" onClick={() => act.mutate({ method: "DELETE", body: { id: r.id } })}><Trash2 /></IconBtn>
              </div>
            )) : <Empty icon={MessageSquareText} title={q ? "Nothing matches" : "No autoresponders yet"} text={q ? undefined : "Add one and rival answers by itself."} />}
          </Panel>
          {PREMIUM_ON && data!.max < data!.premiumMax && <MadeInDiscord>Premium raises the limit to {data!.premiumMax}.</MadeInDiscord>}
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- giveaways */

type Giveaway = { id: number; prize: string; status: string; winners: number; entries: number; endsAt: string; channelId: string; host?: Person };

type GiveawayTab = "list" | "message" | "form";
const GIVEAWAY_TABS: { id: GiveawayTab; label: string; desc: string }[] = [
  { id: "list", label: "Giveaways", desc: "Start them in Discord with /giveaway; follow them here." },
  { id: "message", label: "Message", desc: "Design the card rival posts for a giveaway." },
  { id: "form", label: "Winner form", desc: "Questions winners answer so the host can send the prize." },
];

export function GiveawaysPage({ id }: { id: string }) {
  // ?view=message or ?view=form opens that view (the bot's settings panel links here).
  // Read after the first paint, so the server's page and the browser's first render agree.
  const [tab, setTab] = useState<GiveawayTab>("list");
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("view");
    if (v === "message" || v === "form") setTab(v);
  }, []);
  const pick = (next: GiveawayTab) => {
    setTab(next);
    try {
      const url = new URL(window.location.href);
      if (next === "list") url.searchParams.delete("view"); else url.searchParams.set("view", next);
      window.history.replaceState(window.history.state, "", url);
    } catch { /* the address stays as it was */ }
  };
  const head = GIVEAWAY_TABS.find((t) => t.id === tab)!;
  return (
    <div>
      <PageHead title="Giveaways" desc={head.desc} aside={<Seg className="gd-tabs" label="Giveaway pages" value={tab} onChange={pick} items={GIVEAWAY_TABS.map(({ id: t, label }) => ({ id: t, label }))} />} />
      {tab === "message" ? <GiveawayMessage id={id} /> : tab === "form" ? <GiveawayWinnerForm id={id} /> : <GiveawayList id={id} />}
    </div>
  );
}

function GiveawayList({ id }: { id: string }) {
  const guild = useBotGuild(id);
  const { request } = useList<{ items: Giveaway[] }>(id, "giveaways");
  const [view, setView] = useState<"running" | "ended">("running");
  const items = (request.data?.items ?? []).filter((g) => (view === "running" ? g.status === "running" : g.status !== "running"));
  return (
    <div>
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          <Seg className="mb-5" label="Giveaways" value={view} onChange={setView} items={[{ id: "running", label: "Running", count: request.data.items.filter((g) => g.status === "running").length }, { id: "ended", label: "Ended", count: request.data.items.filter((g) => g.status !== "running").length }]} />
          <Panel>
            {items.length ? items.map((g) => (
              <div key={g.id} className="g-list-item">
                <span className="g-tile g-tile-sm g-tile-mute"><Gift /></span>
                <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-medium">{g.prize}</div><div className="mt-1 text-[14px] font-light text-[#8d8d93]"><ChannelTag guild={guild.data} id={g.channelId} /> · {g.entries.toLocaleString()} entries · {g.winners} winner{g.winners === 1 ? "" : "s"}</div></div>
                <span className="text-[13.5px] text-[#8d8d93]">{view === "running" ? `ends ${ago(g.endsAt)}` : ago(g.endsAt)}</span>
              </div>
            )) : <Empty icon={Gift} title={view === "running" ? "No giveaways running" : "No finished giveaways"} text="Start one with `/giveaway start`." />}
          </Panel>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------- feeds */

type Feed = { id: number; platform: string; handle: string; channelId: string; pingRoleId: string | null; lastChecked: string | null };

export function FeedsPage({ id }: { id: string }) {
  const guild = useBotGuild(id);
  const { request, act } = useList<{ items: Feed[] }>(id, "feeds");
  return (
    <div>
      <PageHead title="Social feeds" desc="Post in Discord whenever a creator uploads." />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          <p className="g-text mb-6">rival checks every account below and posts in its channel whenever they upload.</p>
          <ListHead title="Following" count={request.data.items.length} />
          <Panel>
            {request.data.items.length ? request.data.items.map((f) => (
              <div key={f.id} className="g-list-item">
                <span className="g-tile g-tile-sm g-tile-mute"><Rss /></span>
                <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-medium">{f.handle} <span className="font-light text-[#8d8d93]">· {f.platform}</span></div><div className="mt-1 text-[14px] font-light text-[#8d8d93]"><ChannelTag guild={guild.data} id={f.channelId} />{f.pingRoleId ? ` · pings @${roleName(guild.data, f.pingRoleId)}` : ""}{f.lastChecked ? ` · checked ${ago(f.lastChecked)}` : ""}</div></div>
                <IconBtn label="Unfollow" onClick={() => act.mutate({ method: "DELETE", body: { id: f.id } })}><Trash2 /></IconBtn>
              </div>
            )) : <Empty icon={Rss} title="Not following anyone yet" text="Follow an account and rival announces everything new in the channel you pick." />}
          </Panel>
          <MadeInDiscord>Follow accounts in Discord with <code className="g-code">/feeds add</code>; unfollow them here.</MadeInDiscord>
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- counters */

type Counter = { channelId: string; kind: string; template: string; lastValue: string | null };

export function CountersPage({ id }: { id: string }) {
  const guild = useBotGuild(id);
  const { request, act } = useList<{ items: Counter[] }>(id, "counters");
  return (
    <div>
      <PageHead title="Stat counters" desc="Channels whose names show live numbers, like members or boosts." />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          <ListHead title="Counters" count={request.data.items.length} />
          <Panel>
            {request.data.items.length ? request.data.items.map((c) => (
              <div key={c.channelId} className="g-list-item">
                <span className="g-tile g-tile-sm g-tile-mute"><Gauge /></span>
                <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-medium">{c.template}</div><div className="mt-1 text-[14px] font-light text-[#8d8d93]">{c.kind}{c.lastValue ? ` · now ${c.lastValue}` : ""} · <ChannelTag guild={guild.data} id={c.channelId} /></div></div>
                <IconBtn label="Remove counter" onClick={() => act.mutate({ method: "DELETE", body: { channelId: c.channelId } })}><Trash2 /></IconBtn>
              </div>
            )) : <Empty icon={Gauge} title="No counters" text="Make one in Discord with `,counter add`." />}
          </Panel>
        </>
      )}
    </div>
  );
}

/* --------------------------------------------------------- per-command rules */

type Rule = { disabled?: boolean; channels?: string[]; roles?: string[] };
type Cmd = { name: string; module: string; description: string; subcommands: number };

export function CommandsPage({ id }: { id: string }) {
  const { request, act } = useList<{ commands: Cmd[]; overrides: Record<string, Rule> }>(id, "commands");
  const [q, setQ] = useState("");
  const [module, setModule] = useState("all");
  const data = request.data;
  const modules = useMemo(() => [...new Set((data?.commands ?? []).map((c) => c.module))].sort(), [data]);
  const list = (data?.commands ?? []).filter((c) => (module === "all" || c.module === module) && (!q || `${c.name} ${c.description}`.toLowerCase().includes(q.toLowerCase())));
  const off = Object.entries(data?.overrides ?? {}).filter(([, r]) => r.disabled).length;
  return (
    <div>
      <PageHead title="Commands" desc="Switch single commands off in this server. Whole modules are under General." />
      {request.isPending ? <Loading /> : request.error ? <Problem error={request.error} onRetry={() => void request.refetch()} /> : (
        <>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row">
            <label className="g-search flex-1"><Search /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${data!.commands.length} commands`} aria-label="Search commands" /></label>
            <select className="g-select sm:!w-56" value={module} onChange={(e) => setModule(e.target.value)} aria-label="Module"><option value="all">All modules</option>{modules.map((m) => <option key={m} value={m}>{m}</option>)}</select>
          </div>
          {off > 0 && <p className="mb-4 text-[14px] font-light text-[#8d8d93]">{off} command{off === 1 ? " is" : "s are"} off.</p>}
          <Panel>
            {list.length ? list.slice(0, 150).map((c) => {
              const rule = data!.overrides[c.name] ?? {};
              return (
                <Row key={c.name} title={<span className="font-mono text-[14px]">{c.name}</span>} desc={<>{c.description}{(rule.channels?.length || rule.roles?.length) ? <span className="text-[#67676b]"> · limited to {rule.channels?.length ? `${rule.channels.length} channel${rule.channels.length === 1 ? "" : "s"}` : ""}{rule.channels?.length && rule.roles?.length ? " and " : ""}{rule.roles?.length ? `${rule.roles.length} role${rule.roles.length === 1 ? "" : "s"}` : ""}</span> : null}</>}>
                  <Toggle on={!rule.disabled} label={c.name} onChange={(on) => act.mutate({ method: "PUT", body: { path: c.name, disabled: !on, channels: rule.channels ?? [], roles: rule.roles ?? [] } })} />
                </Row>
              );
            }) : <Empty icon={Terminal} title="No commands match" />}
          </Panel>
          {list.length > 150 && <p className="mt-3 text-[14px] font-light text-[#67676b]">Showing 150 of {list.length}. Search to narrow it down.</p>}
        </>
      )}
    </div>
  );
}

