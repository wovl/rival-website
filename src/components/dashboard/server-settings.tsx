/**
 * Server Settings inside "My server" (hesis, 2026-11-26, with screenshots of Discord's own server settings on a phone:
 * "add server settings to the dashboard, make it include everything rival can see or edit… as Discord-like as
 * possible, in rival's styling"). Opened from the server's name in My server (GuildSidebar's menu and the
 * "Server Settings" row). Laid out like Discord's: on a phone one list (Settings, Expression, People, Moderation)
 * whose rows open full-screen pages with a back arrow; from 1024px the list stays on the left beside the page.
 *
 * Everything comes from the bot's GET guilds/:id/server (and ?part= for invites, bans, webhooks, templates, the audit
 * log and Discord's AutoMod), and every change is a POST of { op, … } that the bot checks for the person and for
 * rival (its modules/dashboard/serversettings.js). The page greys out what the bot would refuse and shows the bot's
 * reason when it does. Pictures go to guilds/:id/server/upload. ds-* styles at the end of styles.css.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlignLeft, ArrowLeft, Bot, ChevronRight, ClipboardList, Copy, Hammer, Info, Link as LinkIcon, Link2, Puzzle, Shield, ShieldCheck,
  Smile, Sticker, Swords, Tag, Users, X, type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { botApi } from "@/lib/bot-api";
import { ServerMembers } from "./members-pane";
import type { DashGuild } from "./shell";
import { AuditPage, AutomodPage, BansPage, ChannelsPage, EmojiPage, IntegrationsPage, InvitesPage, RolesPage, StickersPage, TemplatePage } from "./server-settings-pages";

/* ------------------------------------------------------------------ what the bot sends */

export type Can = { manageGuild: boolean; manageChannels: boolean; manageRoles: boolean; manageExpressions: boolean; manageWebhooks: boolean; banMembers: boolean; viewAuditLog: boolean; createInvite: boolean };
export type SChannel = { id: string; name: string; type: "text" | "voice" | "category" | "announcement" | "forum" | "stage" | "media"; parent: string | null; position: number; topic: string | null; nsfw: boolean; slowmode: number; userLimit: number; private: boolean };
export type SRole = { id: string; name: string; color: string | null; position: number; hoist: boolean; mentionable: boolean; managed: boolean; everyone: boolean; icon: string | null; emoji: string | null; members: number; permissions: string[]; editable: boolean };
export type SPerson = { id: string; name: string; username: string; avatar: string | null };
export type SEmoji = { id: string; name: string; animated: boolean; url: string; by: SPerson | null; available: boolean };
export type SSticker = { id: string; name: string; description: string; tags: string; url: string; format: number; by: SPerson | null; available: boolean };
export type ServerData = {
  can: Can; bounty: Can; owner: boolean;
  server: {
    id: string; name: string; icon: string | null; banner: string | null; description: string | null; community: boolean; features: string[];
    tier: number; boosts: number; members: number; afkChannel: string | null; afkTimeout: number; systemChannel: string | null;
    system: { joins: boolean; joinReplies: boolean; boosts: boolean; tips: boolean }; notifications: "all" | "mentions";
    verification: "none" | "low" | "medium" | "high" | "highest"; filter: "off" | "no_roles" | "everyone"; mfa: boolean; rulesChannel: string | null;
    vanity: { code: string; uses: number | null } | null; tag: { tag: string; badge: string | null } | null; paused: { invites: string | null; dms: string | null };
  };
  channels: SChannel[]; roles: SRole[]; emojis: SEmoji[]; stickers: SSticker[]; limits: { emoji: number; stickers: number }; permissionNames: string[];
};

export const settingsKey = (id: string, part = "") => (part ? ["server-settings", id, part] : ["server-settings", id]);
export function useServer(guildId: string) {
  return useQuery({ queryKey: settingsKey(guildId), queryFn: () => botApi<ServerData>(`guilds/${guildId}/server`), retry: false, staleTime: 15_000 });
}
export function usePart<T>(guildId: string, part: string, on = true) {
  return useQuery({ queryKey: settingsKey(guildId, part), queryFn: () => botApi<T>(`guilds/${guildId}/server?part=${part}`), retry: false, enabled: on, staleTime: 10_000 });
}
/** One change: { op, …fields }. `upload` sends it to the picture path. The bot's message is shown as a toast. */
export function useChange(guildId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ upload, ...body }: { op: string; upload?: boolean; [k: string]: unknown }) =>
      botApi<{ message?: string; link?: string | null }>(`guilds/${guildId}/server${upload ? "/upload" : ""}`, { method: "POST", body }),
    onSuccess: (data) => {
      toast.success(data?.message ?? "Done.");
      void queryClient.invalidateQueries({ queryKey: ["server-settings", guildId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

/* ------------------------------------------------------------------ small pieces, shared with the pages */

export function Group({ title, children, note }: { title?: ReactNode; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="ds-group">
      {title && <h3 className="ds-group-title">{title}</h3>}
      <div className="ds-card">{children}</div>
      {note && <p className="ds-note">{note}</p>}
    </section>
  );
}
export function Row({ icon: Icon, label, sub, right, onClick, chevron = Boolean(onClick), danger, disabled }: {
  icon?: LucideIcon | undefined; label: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: (() => void) | undefined; chevron?: boolean; danger?: boolean; disabled?: boolean;
}) {
  const inner = (
    <>
      {Icon && <Icon className="ds-row-icon" aria-hidden />}
      <span className="ds-row-main"><span className="ds-row-label">{label}</span>{sub && <span className="ds-row-sub">{sub}</span>}</span>
      {right}
      {chevron && <ChevronRight className="ds-row-chev" aria-hidden />}
    </>
  );
  return onClick
    ? <button type="button" className="ds-row" data-danger={danger || undefined} disabled={disabled} onClick={onClick}>{inner}</button>
    : <div className="ds-row" data-danger={danger || undefined}>{inner}</div>;
}
export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className="ds-switch" data-on={on || undefined} onClick={() => onChange(!on)} />;
}
export function Field({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return <label className="ds-field"><span className="ds-field-label">{label}</span>{children}{hint && <span className="ds-field-hint">{hint}</span>}</label>;
}
/** A sheet over the page: from the bottom on a phone, a box in the middle on wide screens. */
export function Sheet({ title, onClose, children, foot }: { title: ReactNode; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  return (
    <div className="ds-sheet-wrap">
      <button type="button" className="ds-sheet-scrim" aria-label="Close" onClick={onClose} />
      <div className="ds-sheet" role="dialog" aria-modal aria-label={typeof title === "string" ? title : undefined}>
        <div className="ds-sheet-head"><h4>{title}</h4><button type="button" className="ds-icon-btn" aria-label="Close" onClick={onClose}><X /></button></div>
        <div className="ds-sheet-body">{children}</div>
        {foot && <div className="ds-sheet-foot">{foot}</div>}
      </div>
    </div>
  );
}
/** Are you sure? Removing anything goes through this, and only then is `confirm: true` sent. */
export function useConfirm() {
  const [ask, setAsk] = useState<{ title: string; detail: string; yes: string; run: () => void } | null>(null);
  const node = ask && (
    <Sheet title={ask.title} onClose={() => setAsk(null)} foot={<>
      <button type="button" className="ds-btn ds-btn-ghost" onClick={() => setAsk(null)}>Cancel</button>
      <button type="button" className="ds-btn ds-btn-red" onClick={() => { ask.run(); setAsk(null); }}>{ask.yes}</button>
    </>}>
      <p className="ds-text">{ask.detail}</p>
    </Sheet>
  );
  return { confirm: (title: string, detail: string, yes: string, run: () => void) => setAsk({ title, detail, yes, run }), node };
}
export const readFile = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error("That file couldn't be read."));
  reader.readAsDataURL(file);
});
export const copy = (text: string) => { void navigator.clipboard?.writeText(text).then(() => toast.success("Copied.")).catch(() => toast.error("Couldn't copy that.")); };
export function Person({ p, size = 22 }: { p: SPerson | null; size?: number }) {
  if (!p) return null;
  return <span className="ds-person">{p.avatar ? <img src={p.avatar} alt="" width={size} height={size} /> : <i style={{ width: size, height: size }} />}<span>{p.name}</span></span>;
}
export function Missing({ text }: { text: string }) {
  return <div className="ds-missing"><ShieldCheck aria-hidden /><p>{text}</p></div>;
}
export const ago = (d: string | null) => {
  if (!d) return "";
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

/* ------------------------------------------------------------------ the list of pages, in Discord's order */

type PageId = "overview" | "channels" | "integrations" | "tag" | "vanity" | "template" | "emoji" | "stickers" | "members" | "roles" | "invites" | "moderation" | "automod" | "audit" | "bans" | "security";
const GROUPS: { title: string; items: { id: PageId; label: string; icon: LucideIcon }[] }[] = [
  { title: "Settings", items: [
    { id: "overview", label: "Overview", icon: Info }, { id: "channels", label: "Channels", icon: AlignLeft }, { id: "integrations", label: "Integrations", icon: Puzzle },
    { id: "tag", label: "Server Tag", icon: Tag }, { id: "vanity", label: "Custom Invite Link", icon: Link2 }, { id: "template", label: "Server Template", icon: ClipboardList },
  ] },
  { title: "Expression", items: [{ id: "emoji", label: "Emoji", icon: Smile }, { id: "stickers", label: "Stickers", icon: Sticker }] },
  { title: "People", items: [{ id: "members", label: "Members", icon: Users }, { id: "roles", label: "Roles", icon: Shield }, { id: "invites", label: "Invites", icon: LinkIcon }] },
  { title: "Moderation", items: [
    { id: "moderation", label: "Moderation", icon: Swords }, { id: "automod", label: "AutoMod", icon: Bot }, { id: "audit", label: "Audit Log", icon: ClipboardList },
    { id: "bans", label: "Bans", icon: Hammer }, { id: "security", label: "Security", icon: ShieldCheck },
  ] },
];
const LABEL = Object.fromEntries(GROUPS.flatMap((g) => g.items.map((i) => [i.id, i.label]))) as Record<PageId, string>;

function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return wide;
}

export function ServerSettings({ guild, onClose }: { guild: DashGuild; onClose: () => void }) {
  const wide = useWide();
  const [page, setPage] = useState<PageId | null>(null);
  const shown: PageId | null = page ?? (wide ? "overview" : null);
  const data = useServer(guild.id);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".ds-sheet")) onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const icon = data.data?.server.icon ?? guild.icon;
  return (
    <div className="ds" role="dialog" aria-modal aria-label="Server Settings">
      <aside className="ds-nav" data-away={(!wide && shown !== null) || undefined}>
        <div className="ds-bar">
          <button type="button" className="ds-icon-btn" aria-label="Close Server Settings" onClick={onClose}><X /></button>
          <h2>Server Settings</h2>
          <span className="ds-bar-gap" />
        </div>
        <div className="ds-scroll">
          <div className="ds-who">
            {icon ? <img src={icon} alt="" /> : <span className="ds-who-blank">{guild.name.slice(0, 1)}</span>}
            <b>{data.data?.server.name ?? guild.name}</b>
          </div>
          {GROUPS.map((g) => (
            <Group key={g.title} title={g.title}>
              {g.items.map((item) => (
                <button key={item.id} type="button" className="ds-row" data-on={shown === item.id || undefined} onClick={() => setPage(item.id)}>
                  <item.icon className="ds-row-icon" aria-hidden />
                  <span className="ds-row-main"><span className="ds-row-label">{item.label}</span></span>
                  <ChevronRight className="ds-row-chev" aria-hidden />
                </button>
              ))}
            </Group>
          ))}
          <p className="ds-foot-note">Changes made here are done by rival in Discord, with your permissions: you can only change what you could change in Discord yourself.</p>
        </div>
      </aside>
      <section className="ds-page" data-away={(!wide && shown === null) || undefined}>
        {shown && (
          <>
            <div className="ds-bar">
              <button type="button" className="ds-icon-btn ds-back" aria-label="Back" onClick={() => setPage(null)}><ArrowLeft /></button>
              <h2>{LABEL[shown]}</h2>
              <button type="button" className="ds-icon-btn ds-close-wide" aria-label="Close Server Settings" onClick={onClose}><X /></button>
            </div>
            <div className="ds-scroll" key={shown}>
              {data.isPending ? <p className="ds-loading">Loading…</p>
                : data.error ? <Missing text={data.error.message} />
                  : <Page id={shown} guild={guild} d={data.data!} />}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function Page({ id, guild, d }: { id: PageId; guild: DashGuild; d: ServerData }) {
  switch (id) {
    case "overview": return <OverviewPage guildId={guild.id} d={d} />;
    case "channels": return <ChannelsPage guildId={guild.id} d={d} />;
    case "integrations": return <IntegrationsPage guildId={guild.id} d={d} />;
    case "tag": return <TagPage d={d} />;
    case "vanity": return <VanityPage d={d} />;
    case "template": return <TemplatePage guildId={guild.id} d={d} />;
    case "emoji": return <EmojiPage guildId={guild.id} d={d} />;
    case "stickers": return <StickersPage guildId={guild.id} d={d} />;
    case "members": return <div className="ds-members"><ServerMembers guild={guild} /></div>;
    case "roles": return <RolesPage guildId={guild.id} d={d} />;
    case "invites": return <InvitesPage guildId={guild.id} d={d} />;
    case "moderation": return <ModerationPage guildId={guild.id} d={d} />;
    case "automod": return <AutomodPage guildId={guild.id} d={d} />;
    case "audit": return <AuditPage guildId={guild.id} d={d} />;
    case "bans": return <BansPage guildId={guild.id} d={d} />;
    case "security": return <SecurityPage guildId={guild.id} d={d} />;
  }
}

/* ------------------------------------------------------------------ Overview */

const TIMEOUTS: [number, string][] = [[60, "1 minute"], [300, "5 minutes"], [900, "15 minutes"], [1800, "30 minutes"], [3600, "1 hour"]];
type Draft = { name: string; afkChannel: string; afkTimeout: number; systemChannel: string; system: ServerData["server"]["system"]; notifications: "all" | "mentions" };
const draftOf = (s: ServerData["server"]): Draft => ({ name: s.name, afkChannel: s.afkChannel ?? "", afkTimeout: s.afkTimeout, systemChannel: s.systemChannel ?? "", system: { ...s.system }, notifications: s.notifications });

function OverviewPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const change = useChange(guildId);
  const saved = draftOf(d.server);
  const [draft, setDraft] = useState<Draft>(saved);
  useEffect(() => setDraft(draftOf(d.server)), [d.server]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const may = d.can.manageGuild && d.bounty.manageGuild;
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const voice = d.channels.filter((c) => c.type === "voice");
  const text = d.channels.filter((c) => c.type === "text");
  const pickIcon = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1_000_000) { toast.error("The server picture has to be under 1 MB."); return; }
    change.mutate({ op: "icon", upload: true, image: await readFile(file) });
  };
  const save = () => change.mutate({
    op: "overview", name: draft.name, afkChannel: draft.afkChannel || null, afkTimeout: draft.afkTimeout,
    systemChannel: draft.systemChannel || null, system: draft.system, notifications: draft.notifications,
  });
  return (
    <div className="ds-stack">
      {!may && <Missing text={d.can.manageGuild ? "rival needs Manage Server to change these. Turn it on for rival's role in Roles." : "You need Manage Server in Discord to change these."} />}
      <div className="ds-icon-edit">
        {d.server.icon ? <img src={d.server.icon} alt="" /> : <span className="ds-who-blank">{d.server.name.slice(0, 1)}</span>}
        <div className="ds-icon-btns">
          <label className="ds-btn ds-btn-main" data-off={!may || undefined}>Change picture<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden disabled={!may} onChange={(e) => void pickIcon(e.target.files?.[0])} /></label>
          {d.server.icon && <button type="button" className="ds-btn ds-btn-ghost" disabled={!may} onClick={() => change.mutate({ op: "icon", upload: true, image: null })}>Remove</button>}
          <span className="ds-field-hint">At least 128x128, under 1 MB.</span>
        </div>
      </div>
      <Field label="Server Name"><input className="ds-input" value={draft.name} maxLength={100} disabled={!may} onChange={(e) => set({ name: e.target.value })} /></Field>

      <h3 className="ds-h">Inactive Settings</h3>
      <p className="ds-text">Automatically move members to this channel and mute them when they have been idle for longer than the inactive timeout. This does not affect browsers.</p>
      <Group>
        <Row label="Inactive Channel" right={
          <select className="ds-select" value={draft.afkChannel} disabled={!may} onChange={(e) => set({ afkChannel: e.target.value })} aria-label="Inactive Channel">
            <option value="">No Inactive Channel</option>{voice.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>} />
        <Row label="Inactive Timeout" disabled={!draft.afkChannel} right={
          <select className="ds-select" value={draft.afkTimeout} disabled={!may || !draft.afkChannel} onChange={(e) => set({ afkTimeout: Number(e.target.value) })} aria-label="Inactive Timeout">
            {TIMEOUTS.map(([s, l]) => <option key={s} value={s}>{l}</option>)}
          </select>} />
      </Group>

      <h3 className="ds-h">System Messages Settings</h3>
      <p className="ds-text">This is the channel Discord sends system event messages to. These can be turned off at any time.</p>
      <Group>
        <Row label="Channel" right={
          <select className="ds-select" value={draft.systemChannel} disabled={!may} onChange={(e) => set({ systemChannel: e.target.value })} aria-label="System messages channel">
            <option value="">No System Messages</option>{text.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
          </select>} />
        <Row label="Send a random welcome message when someone joins this server." right={<Switch label="Welcome messages" on={draft.system.joins} disabled={!may} onChange={(v) => set({ system: { ...draft.system, joins: v } })} />} />
        <Row label="Prompt members to reply to welcome messages with a sticker." right={<Switch label="Sticker replies" on={draft.system.joinReplies} disabled={!may} onChange={(v) => set({ system: { ...draft.system, joinReplies: v } })} />} />
        <Row label="Send a message when someone boosts this server." right={<Switch label="Boost messages" on={draft.system.boosts} disabled={!may} onChange={(v) => set({ system: { ...draft.system, boosts: v } })} />} />
        <Row label="Send helpful tips for server setup." right={<Switch label="Setup tips" on={draft.system.tips} disabled={!may} onChange={(v) => set({ system: { ...draft.system, tips: v } })} />} />
      </Group>

      <h3 className="ds-h">Default Notification Settings</h3>
      <p className="ds-text">This decides whether members who haven't set their own notification settings get a notification for every message in this server, or only when they're @mentioned.</p>
      <Group>
        {(["all", "mentions"] as const).map((n) => (
          <button key={n} type="button" className="ds-row" disabled={!may} onClick={() => set({ notifications: n })}>
            <span className="ds-radio" data-on={draft.notifications === n || undefined} aria-hidden />
            <span className="ds-row-main"><span className="ds-row-label">{n === "all" ? "All Messages" : "Only @mentions"}</span></span>
          </button>
        ))}
      </Group>

      {dirty && (
        <div className="ds-savebar">
          <span>Careful, you have unsaved changes!</span>
          <button type="button" className="ds-btn ds-btn-ghost" onClick={() => setDraft(saved)}>Reset</button>
          <button type="button" className="ds-btn ds-btn-main" disabled={change.isPending} onClick={save}>{change.isPending ? "Saving…" : "Save Changes"}</button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Server Tag and Custom Invite Link (Discord keeps these to itself) */

function TagPage({ d }: { d: ServerData }) {
  const t = d.server.tag;
  return (
    <div className="ds-stack">
      <p className="ds-text">A tag your members can show next to their name. Anyone outside the server can open its Server Profile through the tag.</p>
      <Group title="Server Tag">
        <Row label="Server Tag" right={t ? <span className="ds-tag">{t.badge && <img src={t.badge} alt="" />}{t.tag}</span> : <span className="ds-row-sub">Not seen</span>} />
      </Group>
      {t && (
        <Group title="Preview">
          <div className="ds-tag-preview">
            <p><b>{d.server.name}</b> <span className="ds-tag">{t.badge && <img src={t.badge} alt="" />}{t.tag}</span></p>
            <p className="ds-row-sub">This is how members wearing your tag show up.</p>
          </div>
        </Group>
      )}
      <p className="ds-note">Discord lets only the server owner set the tag, in the Discord app (Server Settings → Server Tag); bots can't change it. rival reads it from members who wear it{t ? "" : ", and nobody here is wearing it right now"}.</p>
    </div>
  );
}

function VanityPage({ d }: { d: ServerData }) {
  const v = d.server.vanity;
  return (
    <div className="ds-stack">
      {v ? (
        <>
          <div className="ds-vanity"><span>discord.gg/</span><b>{v.code}</b><button type="button" className="ds-icon-btn" aria-label="Copy the link" onClick={() => copy(`https://discord.gg/${v.code}`)}><Copy /></button></div>
          {v.uses != null && <p className="ds-text">Used <b>{v.uses.toLocaleString()}</b> time{v.uses === 1 ? "" : "s"}.</p>}
          <p className="ds-text">Anyone with this link can join the server, and it needs one text channel everyone can see to work. This server is open to everyone at <b>https://discord.gg/{v.code}</b>.</p>
        </>
      ) : <p className="ds-text">This server has no custom invite link. Discord gives them to servers at boost level 3, and to partnered and verified servers.</p>}
      <p className="ds-note">Discord lets only people change the custom link, in the Discord app; bots can read it but not set it.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ Moderation and Security */

const VERIFY: { id: ServerData["server"]["verification"]; label: string; text: string }[] = [
  { id: "none", label: "None", text: "Unrestricted" },
  { id: "low", label: "Low", text: "Must have a verified email on their Discord account." },
  { id: "medium", label: "Medium", text: "Must also be registered on Discord for longer than 5 minutes." },
  { id: "high", label: "High", text: "Must also be a member of this server for longer than 10 minutes." },
  { id: "highest", label: "Highest", text: "Must have a verified phone on their Discord account." },
];
const FILTER: { id: ServerData["server"]["filter"]; label: string }[] = [
  { id: "off", label: "Don't scan any media content" },
  { id: "no_roles", label: "Scan media content from members without a role" },
  { id: "everyone", label: "Scan media content from all members" },
];

function ModerationPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const change = useChange(guildId);
  const may = d.can.manageGuild && d.bounty.manageGuild;
  return (
    <div className="ds-stack">
      {!may && <Missing text={d.can.manageGuild ? "rival needs Manage Server to change these." : "You need Manage Server in Discord to change these."} />}
      <Group title="Verification Level" note="Members of the server must meet the following criteria before they can send messages in text channels or start a DM. This doesn't apply to members with a role.">
        {VERIFY.map((v) => (
          <button key={v.id} type="button" className="ds-row" disabled={!may || change.isPending || (d.server.community && v.id === "none")} onClick={() => v.id !== d.server.verification && change.mutate({ op: "overview", verification: v.id })}>
            <span className="ds-radio" data-on={d.server.verification === v.id || undefined} aria-hidden />
            <span className="ds-row-main"><span className="ds-row-label">{v.label}</span><span className="ds-row-sub">{v.text}</span></span>
          </button>
        ))}
      </Group>
      <Group title="Explicit Image Filter" note={d.server.community ? "Community servers have to scan media from everyone." : "Automatically block messages with explicit media."}>
        {FILTER.map((f) => (
          <button key={f.id} type="button" className="ds-row" disabled={!may || change.isPending || (d.server.community && f.id !== "everyone")} onClick={() => f.id !== d.server.filter && change.mutate({ op: "overview", filter: f.id })}>
            <span className="ds-radio" data-on={d.server.filter === f.id || undefined} aria-hidden />
            <span className="ds-row-main"><span className="ds-row-label">{f.label}</span></span>
          </button>
        ))}
      </Group>
      <Group title="Two-Factor Authentication" note="Only the server owner can change this, in Discord, with 2FA on their own account.">
        <Row label="Require 2FA for moderator actions" right={<span className="ds-pill" data-on={d.server.mfa || undefined}>{d.server.mfa ? "On" : "Off"}</span>} />
      </Group>
    </div>
  );
}

const until = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { hour: "numeric", minute: "2-digit", day: "numeric", month: "short" }) : "");

function SecurityPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const change = useChange(guildId);
  const may = d.can.manageGuild && d.bounty.manageGuild;
  const { invites, dms } = d.server.paused;
  return (
    <div className="ds-stack">
      <p className="ds-text">Security actions for a raid or a spam wave. Each lasts up to 24 hours, as in Discord.</p>
      <Group title="Security Actions">
        <Row label="Pause Invites" sub={invites ? `Paused until ${until(invites)}. Nobody new can join.` : "Invite links stay visible, but nobody new can join."}
          right={<Switch label="Pause invites" on={Boolean(invites)} disabled={!may || change.isPending} onChange={(v) => change.mutate({ op: "pause", invites: v })} />} />
        <Row label="Pause DMs" sub={dms ? `Paused until ${until(dms)}.` : "Members who aren't friends can't DM each other."}
          right={<Switch label="Pause DMs" on={Boolean(dms)} disabled={!may || change.isPending} onChange={(v) => change.mutate({ op: "pause", dms: v })} />} />
      </Group>
      <Group title="Safety Setup">
        <Row label="Verification Level" right={<span className="ds-pill">{VERIFY.find((v) => v.id === d.server.verification)?.label}</span>} />
        <Row label="Explicit Image Filter" right={<span className="ds-pill">{d.server.filter === "off" ? "Off" : d.server.filter === "everyone" ? "Everyone" : "No roles"}</span>} />
        <Row label="Require 2FA for moderation" right={<span className="ds-pill" data-on={d.server.mfa || undefined}>{d.server.mfa ? "On" : "Off"}</span>} />
      </Group>
      {!may && <p className="ds-note">{d.can.manageGuild ? "rival needs Manage Server to pause invites or DMs." : "You need Manage Server in Discord to pause invites or DMs."}</p>}
      <p className="ds-note">rival's own protection (antinuke, raid and join gate) is under Security in the dashboard's settings.</p>
    </div>
  );
}

