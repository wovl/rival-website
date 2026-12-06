/**
 * The bigger pages of Server Settings in "My server" (server-settings.tsx has the frame, the shared pieces and the
 * simpler pages). Each reads the bot's guilds/:id/server (or a ?part=) and changes through useChange, which the bot
 * checks for the person and rival. Removing anything asks first (useConfirm) and only then sends `confirm: true`.
 */
import { Copy, Folder, Hash, Image as ImageIcon, Megaphone, MessagesSquare, Mic, MoreVertical, Plus, Search, Trash2, Volume2, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Field, Group, Missing, Person, Row, Sheet, Switch, ago, copy, readFile, useChange, useConfirm, usePart,
  type SChannel, type SPerson, type SRole, type ServerData,
} from "./server-settings";

const KIND: Record<SChannel["type"], LucideIcon> = { text: Hash, voice: Volume2, category: Folder, announcement: Megaphone, forum: MessagesSquare, stage: Mic, media: ImageIcon };
const why = (d: ServerData, key: keyof ServerData["can"], perm: string) =>
  !d.can[key] ? `You need ${perm} in Discord to change this.` : !d.bounty[key] ? `rival needs ${perm} to change this. Turn it on for rival's role in Roles.` : null;

/* ------------------------------------------------------------------ Channels */

const SLOWMODE: [number, string][] = [[0, "Off"], [5, "5s"], [10, "10s"], [15, "15s"], [30, "30s"], [60, "1m"], [120, "2m"], [300, "5m"], [600, "10m"], [900, "15m"], [1800, "30m"], [3600, "1h"], [7200, "2h"], [21600, "6h"]];

export function ChannelsPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const change = useChange(guildId);
  const ask = useConfirm();
  const block = why(d, "manageChannels", "Manage Channels");
  const [open, setOpen] = useState<SChannel | "new" | null>(null);
  const cats = d.channels.filter((c) => c.type === "category");
  const loose = d.channels.filter((c) => c.type !== "category" && !c.parent);
  const under = (id: string) => d.channels.filter((c) => c.parent === id && c.type !== "category");
  const row = (c: SChannel) => {
    const K = KIND[c.type];
    return <Row key={c.id} icon={K} label={c.name} sub={c.private ? "Private" : undefined} onClick={() => setOpen(c)} />;
  };
  return (
    <div className="ds-stack">
      {block && <Missing text={block} />}
      {loose.length > 0 && <Group>{loose.map(row)}</Group>}
      {cats.map((cat) => (
        <Group key={cat.id} title={<span className="ds-cat">{cat.name.toUpperCase()}<button type="button" className="ds-link" onClick={() => setOpen(cat)}>Edit</button></span>}>
          {under(cat.id).length ? under(cat.id).map(row) : <Row label={<span className="ds-row-sub">No channels</span>} />}
        </Group>
      ))}
      <p className="ds-note">To change the order, drag them in Discord. Channel permissions are in Discord too, or ask the dashboard's assistant.</p>
      <button type="button" className="ds-fab" disabled={Boolean(block)} onClick={() => setOpen("new")}><Plus /> Create</button>
      {open && <ChannelSheet key={open === "new" ? "new" : open.id} c={open === "new" ? null : open} cats={cats} block={block} busy={change.isPending}
        onClose={() => setOpen(null)}
        onSave={(args) => change.mutate({ op: open === "new" ? "channel.create" : "channel.edit", args }, { onSuccess: () => setOpen(null) })}
        onDelete={(c) => ask.confirm(`Delete ${c.type === "category" ? "" : "#"}${c.name}`, c.type === "category" ? "The category goes; its channels stay, without a category." : "Everything in it goes too. This can't be undone.", "Delete Channel",
          () => change.mutate({ op: "channel.delete", args: { channel: c.id }, confirm: true }, { onSuccess: () => setOpen(null) }))} />}
      {ask.node}
    </div>
  );
}

function ChannelSheet({ c, cats, block, busy, onClose, onSave, onDelete }: {
  c: SChannel | null; cats: SChannel[]; block: string | null; busy: boolean; onClose: () => void;
  onSave: (args: Record<string, unknown>) => void; onDelete: (c: SChannel) => void;
}) {
  const [name, setName] = useState(c?.name ?? "");
  const [type, setType] = useState<SChannel["type"]>(c?.type ?? "text");
  const [topic, setTopic] = useState(c?.topic ?? "");
  const [slow, setSlow] = useState(c?.slowmode ?? 0);
  const [nsfw, setNsfw] = useState(c?.nsfw ?? false);
  const [limit, setLimit] = useState(c?.userLimit ?? 0);
  const [cat, setCat] = useState(c?.parent ?? "");
  const [priv, setPriv] = useState(false);
  const textish = type === "text" || type === "announcement" || type === "forum";
  const save = () => {
    if (!c) { onSave({ name, type, category: cat || undefined, private: priv, ...(textish && topic ? { topic } : {}) }); return; }
    const args: Record<string, unknown> = { channel: c.id };
    if (name !== c.name) args["name"] = name;
    if (textish && topic !== (c.topic ?? "")) args["topic"] = topic;
    if (textish && slow !== c.slowmode) args["slowmode"] = slow;
    if (type !== "category" && type !== "voice" && nsfw !== c.nsfw) args["nsfw"] = nsfw;
    if (type === "voice" && limit !== c.userLimit) args["userLimit"] = limit;
    if (type !== "category" && (cat || null) !== c.parent) args["category"] = cat || null;
    if (Object.keys(args).length === 1) { toast.message("Nothing changed."); return; }
    onSave(args);
  };
  return (
    <Sheet title={c ? (c.type === "category" ? c.name : `#${c.name}`) : "Create Channel"} onClose={onClose} foot={<>
      {c && <button type="button" className="ds-btn ds-btn-red ds-left" disabled={Boolean(block)} onClick={() => onDelete(c)}><Trash2 /> Delete</button>}
      <button type="button" className="ds-btn ds-btn-ghost" onClick={onClose}>Cancel</button>
      <button type="button" className="ds-btn ds-btn-main" disabled={Boolean(block) || busy || !name.trim()} onClick={save}>{c ? "Save" : "Create"}</button>
    </>}>
      {!c && (
        <Field label="Channel Type">
          <div className="ds-choices">
            {(["text", "voice", "announcement", "forum", "stage", "category"] as const).map((t) => {
              const K = KIND[t];
              return <button key={t} type="button" className="ds-choice" data-on={type === t || undefined} onClick={() => setType(t)}><K /> {t === "announcement" ? "Announcement" : t[0]!.toUpperCase() + t.slice(1)}</button>;
            })}
          </div>
        </Field>
      )}
      <Field label={type === "category" ? "Category Name" : "Channel Name"}><input className="ds-input" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder={type === "category" ? "New Category" : "new-channel"} /></Field>
      {textish && <Field label="Channel Topic"><textarea className="ds-input ds-area" value={topic} maxLength={1024} onChange={(e) => setTopic(e.target.value)} placeholder="Let everyone know how to use this channel" /></Field>}
      {c && textish && (
        <Field label="Slowmode">
          <select className="ds-input" value={slow} onChange={(e) => setSlow(Number(e.target.value))}>{SLOWMODE.map(([s, l]) => <option key={s} value={s}>{l}</option>)}</select>
        </Field>
      )}
      {type === "voice" && c && <Field label="User Limit" hint="0 means no limit."><input className="ds-input" type="number" min={0} max={99} value={limit} onChange={(e) => setLimit(Math.max(0, Math.min(99, Number(e.target.value) || 0)))} /></Field>}
      {type !== "category" && (
        <Field label="Category">
          <select className="ds-input" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">No category</option>{cats.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select>
        </Field>
      )}
      {c && type !== "category" && type !== "voice" && type !== "stage" && <div className="ds-line"><span>Age-Restricted Channel</span><Switch label="Age-restricted" on={nsfw} onChange={setNsfw} /></div>}
      {!c && <div className="ds-line"><span>Private Channel<small>Only selected members and roles can see it.</small></span><Switch label="Private" on={priv} onChange={setPriv} /></div>}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ Integrations */

type Hook = { id: string; name: string; avatar: string | null; channel: string; channelName: string | null; kind: "incoming" | "follower" | "app"; from: { server: string | null; channel: string | null } | null; by: SPerson | null; createdAt: string | null };

export function IntegrationsPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const block = why(d, "manageWebhooks", "Manage Webhooks");
  const q = usePart<{ items: Hook[] }>(guildId, "webhooks", !(!d.can.manageWebhooks || !d.bounty.manageWebhooks));
  const change = useChange(guildId);
  const ask = useConfirm();
  const [making, setMaking] = useState(false);
  const [name, setName] = useState("");
  const [channel, setChannel] = useState("");
  if (block) return <Missing text={block.replace("change this", "see the webhooks")} />;
  const items = q.data?.items ?? [];
  const hooks = items.filter((h) => h.kind !== "follower");
  const follows = items.filter((h) => h.kind === "follower");
  const del = (h: Hook) => ask.confirm(`Delete ${h.name}`, "Anything posting through it stops working.", "Delete", () => change.mutate({ op: "webhook.delete", id: h.id, confirm: true }));
  const text = d.channels.filter((c) => c.type === "text" || c.type === "announcement" || c.type === "forum");
  return (
    <div className="ds-stack">
      <Group title={`Webhooks — ${hooks.length}`} note="Webhook links are passwords for posting, so rival never shows them. Copy one in Discord: Edit Channel → Integrations.">
        {q.isPending ? <Row label="Loading…" /> : hooks.length ? hooks.map((h) => (
          <Row key={h.id} label={h.name} sub={<>#{h.channelName ?? "deleted channel"}{h.by ? <> · made by {h.by.name}</> : null}{h.kind === "app" ? " · an app's" : ""}</>}
            right={<button type="button" className="ds-icon-btn" aria-label={`Delete ${h.name}`} onClick={() => del(h)}><Trash2 /></button>} />
        )) : <Row label={<span className="ds-row-sub">No webhooks</span>} />}
        <Row icon={Plus} label="New Webhook" onClick={() => { setName(""); setChannel(text[0]?.id ?? ""); setMaking(true); }} />
      </Group>
      <Group title={`Channels Followed — ${follows.length}`} note="Announcement channels from other servers that post into this one.">
        {follows.length ? follows.map((h) => (
          <Row key={h.id} label={<>{h.from?.server ?? "Another server"} <span className="ds-row-sub">#{h.from?.channel ?? "announcements"}</span></>} sub={<>into #{h.channelName ?? "deleted channel"}</>}
            right={<button type="button" className="ds-icon-btn" aria-label="Unfollow" onClick={() => del(h)}><Trash2 /></button>} />
        )) : <Row label={<span className="ds-row-sub">Not following any channels</span>} />}
      </Group>
      {making && (
        <Sheet title="New Webhook" onClose={() => setMaking(false)} foot={<>
          <button type="button" className="ds-btn ds-btn-ghost" onClick={() => setMaking(false)}>Cancel</button>
          <button type="button" className="ds-btn ds-btn-main" disabled={!channel || change.isPending} onClick={() => change.mutate({ op: "webhook.create", args: { channel, name: name || "Webhook" } }, { onSuccess: () => setMaking(false) })}>Create</button>
        </>}>
          <Field label="Name"><input className="ds-input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Webhook" /></Field>
          <Field label="Channel"><select className="ds-input" value={channel} onChange={(e) => setChannel(e.target.value)}>{text.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</select></Field>
        </Sheet>
      )}
      {ask.node}
    </div>
  );
}

/* ------------------------------------------------------------------ Server Template */

type Template = { code: string; name: string; description: string; uses: number; by: SPerson | null; createdAt: string | null; updatedAt: string | null; unsynced: boolean; link: string };

export function TemplatePage({ guildId, d }: { guildId: string; d: ServerData }) {
  const block = why(d, "manageGuild", "Manage Server");
  const q = usePart<{ items: Template[] }>(guildId, "templates", !block);
  const change = useChange(guildId);
  const ask = useConfirm();
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  if (block) return <Missing text={block} />;
  const t = q.data?.items[0];
  return (
    <div className="ds-stack">
      <p className="ds-text">A server template is an easy way to share your server setup and help anyone create a server instantly. When someone uses your template link, they create a new server pre-filled with the same channels, roles, permissions and settings as yours.</p>
      <Group>
        <div className="ds-copylist">
          <b>Templates will copy:</b>
          <p data-yes>Channels and channel topics</p><p data-yes>Roles and permissions</p><p data-yes>Default server settings</p>
          <b>Templates will not copy:</b>
          <p>Messages or any content</p><p>Members or bots</p><p>Your server icon, Boosts or other perks</p>
        </div>
      </Group>
      {q.isPending ? <p className="ds-loading">Loading…</p> : t ? (
        <>
          <Group title="Your Template">
            <Row label={t.name} sub={<>{t.uses} use{t.uses === 1 ? "" : "s"}{t.updatedAt ? ` · updated ${ago(t.updatedAt)}` : ""}{t.unsynced ? " · has unsynced changes" : ""}</>} />
            <Row label={<span className="ds-mono">{t.link}</span>} right={<button type="button" className="ds-icon-btn" aria-label="Copy the link" onClick={() => copy(t.link)}><Copy /></button>} />
          </Group>
          <div className="ds-btnrow">
            <button type="button" className="ds-btn ds-btn-main" disabled={!t.unsynced || change.isPending} onClick={() => change.mutate({ op: "template.sync", code: t.code })}>Sync Template</button>
            <button type="button" className="ds-btn ds-btn-red" onClick={() => ask.confirm("Delete Template", "The link stops working.", "Delete", () => change.mutate({ op: "template.delete", code: t.code, confirm: true }))}>Delete Template</button>
          </div>
        </>
      ) : (
        <>
          <Field label={<>Template Title <i className="ds-req">*</i></>}><input className="ds-input" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="Who is this server for? E.g. School Club, Artists' Community" /></Field>
          <Field label="Template Description" hint={`${120 - desc.length}`}><textarea className="ds-input ds-area" value={desc} maxLength={120} onChange={(e) => setDesc(e.target.value)} placeholder="What can people do in this server?" /></Field>
          <button type="button" className="ds-btn ds-btn-main ds-wide" disabled={!title.trim() || change.isPending} onClick={() => change.mutate({ op: "template.create", name: title, description: desc })}>Generate Template</button>
        </>
      )}
      {ask.node}
    </div>
  );
}

/* ------------------------------------------------------------------ Emoji */

export function EmojiPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const block = why(d, "manageExpressions", "Manage Expressions");
  const change = useChange(guildId);
  const ask = useConfirm();
  const [adding, setAdding] = useState<{ image: string; name: string } | null>(null);
  const [edit, setEdit] = useState<{ id: string; name: string } | null>(null);
  const statics = d.emojis.filter((e) => !e.animated);
  const moving = d.emojis.filter((e) => e.animated);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 256 * 1024) { toast.error("Emoji have to be under 256 KB."); return; }
    setAdding({ image: await readFile(file), name: file.name.replace(/\.[^.]+$/, "").replace(/[^\w]/g, "_").slice(0, 32) });
  };
  const list = (items: typeof d.emojis) => items.map((e) => (
    <Row key={e.id} label={<span className="ds-emoji"><img src={e.url} alt="" loading="lazy" />:{e.name}:</span>}
      right={<><Person p={e.by} /><button type="button" className="ds-icon-btn" aria-label={`Options for :${e.name}:`} disabled={Boolean(block)} onClick={() => setEdit({ id: e.id, name: e.name })}><MoreVertical /></button></>} />
  ));
  return (
    <div className="ds-stack">
      <label className="ds-btn ds-btn-main ds-wide" data-off={block ? "" : undefined}>Upload Emoji<input type="file" hidden accept="image/png,image/jpeg,image/gif,image/webp" disabled={Boolean(block)} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
      {block && <Missing text={block} />}
      <p className="ds-text">Add up to {d.limits.emoji} custom emoji that anyone can use in this server. Animated GIF emoji may be used by members with Discord Nitro.</p>
      <div className="ds-reqs"><b>UPLOAD REQUIREMENTS</b><p>• File type: JPEG, PNG, GIF, WEBP</p><p>• Under 256 KB</p><p>• Recommended dimensions: 128x128</p><p>• Naming: at least 2 characters, only letters, numbers and underscores</p></div>
      <Group title={`EMOJI — ${Math.max(0, d.limits.emoji - statics.length)} SLOTS AVAILABLE`}>{statics.length ? list(statics) : <Row label={<span className="ds-row-sub">No emoji yet</span>} />}</Group>
      <Group title={`ANIMATED EMOJI — ${Math.max(0, d.limits.emoji - moving.length)} SLOTS AVAILABLE`}>{moving.length ? list(moving) : <Row label={<span className="ds-row-sub">No animated emoji yet</span>} />}</Group>
      {adding && (
        <Sheet title="Upload Emoji" onClose={() => setAdding(null)} foot={<>
          <button type="button" className="ds-btn ds-btn-ghost" onClick={() => setAdding(null)}>Cancel</button>
          <button type="button" className="ds-btn ds-btn-main" disabled={adding.name.length < 2 || change.isPending} onClick={() => change.mutate({ op: "emoji.upload", upload: true, image: adding.image, name: adding.name }, { onSuccess: () => setAdding(null) })}>Upload</button>
        </>}>
          <div className="ds-preview-emoji"><img src={adding.image} alt="" /></div>
          <Field label="Name"><input className="ds-input" value={adding.name} maxLength={32} onChange={(e) => setAdding({ ...adding, name: e.target.value.replace(/[^\w]/g, "_") })} /></Field>
        </Sheet>
      )}
      {edit && (
        <Sheet title={`:${edit.name}:`} onClose={() => setEdit(null)} foot={<>
          <button type="button" className="ds-btn ds-btn-red ds-left" onClick={() => { const e = edit; setEdit(null); ask.confirm(`Delete :${e.name}:`, "It disappears from every message that used it.", "Delete", () => change.mutate({ op: "emoji.delete", id: e.id, confirm: true })); }}><Trash2 /> Delete</button>
          <button type="button" className="ds-btn ds-btn-ghost" onClick={() => setEdit(null)}>Cancel</button>
          <button type="button" className="ds-btn ds-btn-main" disabled={edit.name.length < 2 || change.isPending} onClick={() => change.mutate({ op: "emoji.rename", id: edit.id, name: edit.name }, { onSuccess: () => setEdit(null) })}>Save</button>
        </>}>
          <Field label="Name"><input className="ds-input" value={edit.name} maxLength={32} onChange={(e) => setEdit({ ...edit, name: e.target.value.replace(/[^\w]/g, "_") })} /></Field>
        </Sheet>
      )}
      {ask.node}
    </div>
  );
}

/* ------------------------------------------------------------------ Stickers */

const STICKER_STEPS: [string, number][] = [["Free Slots", 5], ["Level 1", 15], ["Level 2", 30], ["Level 3", 60]];

export function StickersPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const block = why(d, "manageExpressions", "Manage Expressions");
  const change = useChange(guildId);
  const ask = useConfirm();
  const [form, setForm] = useState<{ id?: string; image?: string; name: string; tags: string; description: string } | null>(null);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 512 * 1024) { toast.error("Stickers have to be under 512 KB."); return; }
    if (!/png|gif|apng/.test(file.type)) { toast.error("Stickers are PNG, APNG or GIF."); return; }
    setForm({ image: await readFile(file), name: file.name.replace(/\.[^.]+$/, "").slice(0, 30), tags: "", description: "" });
  };
  return (
    <div className="ds-stack">
      <h3 className="ds-h">Upload a file</h3>
      <p className="ds-text">File should be APNG, PNG or GIF (512 KB max).</p>
      <label className="ds-btn ds-btn-main ds-wide" data-off={block ? "" : undefined}>Create Sticker<input type="file" hidden accept="image/png,image/apng,image/gif" disabled={Boolean(block)} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
      {block && <Missing text={block} />}
      {STICKER_STEPS.map(([label, total], i) => {
        const size = total - (STICKER_STEPS[i - 1]?.[1] ?? 0);
        const here = d.stickers.slice(total - size, total);
        const unlocked = d.limits.stickers >= total;
        return (
          <Group key={label} title={<span className="ds-cat">{label}<small>{unlocked ? `${size - here.length} of ${size} slots available` : "Needs more boosts"}</small></span>}>
            {here.length ? here.map((s) => (
              <Row key={s.id} label={<span className="ds-sticker"><img src={s.url} alt="" loading="lazy" /><span>{s.name}<small><Person p={s.by} size={18} /></small></span></span>}
                onClick={block ? undefined : () => setForm({ id: s.id, name: s.name, tags: s.tags, description: s.description })} />
            )) : <Row label={<span className="ds-row-sub">{unlocked ? "Empty" : "Locked"}</span>} />}
          </Group>
        );
      })}
      {form && (
        <Sheet title={form.id ? "Edit Sticker" : "Create Sticker"} onClose={() => setForm(null)} foot={<>
          {form.id && <button type="button" className="ds-btn ds-btn-red ds-left" onClick={() => { const id = form.id!; const n = form.name; setForm(null); ask.confirm(`Delete ${n}`, "The sticker is removed from the server.", "Delete", () => change.mutate({ op: "sticker.delete", id, confirm: true })); }}><Trash2 /> Delete</button>}
          <button type="button" className="ds-btn ds-btn-ghost" onClick={() => setForm(null)}>Cancel</button>
          <button type="button" className="ds-btn ds-btn-main" disabled={form.name.trim().length < 2 || change.isPending}
            onClick={() => change.mutate(form.id ? { op: "sticker.edit", id: form.id, name: form.name, tags: form.tags, description: form.description } : { op: "sticker.upload", upload: true, image: form.image, name: form.name, tags: form.tags, description: form.description }, { onSuccess: () => setForm(null) })}>{form.id ? "Save" : "Upload"}</button>
        </>}>
          {form.image && <div className="ds-preview-emoji ds-preview-sticker"><img src={form.image} alt="" /></div>}
          <Field label="Sticker Name"><input className="ds-input" value={form.name} maxLength={30} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Related Emoji" hint="One emoji people can type to find it, e.g. 😀"><input className="ds-input" value={form.tags} maxLength={20} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="⭐" /></Field>
          <Field label="Description"><input className="ds-input" value={form.description} maxLength={100} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        </Sheet>
      )}
      {ask.node}
    </div>
  );
}

/* ------------------------------------------------------------------ Roles */

const PERM_GROUPS: [string, string[]][] = [
  ["General Server Permissions", ["ViewChannel", "ManageChannels", "ManageRoles", "CreateGuildExpressions", "ManageGuildExpressions", "ViewAuditLog", "ViewGuildInsights", "ManageWebhooks", "ManageGuild"]],
  ["Membership Permissions", ["CreateInstantInvite", "ChangeNickname", "ManageNicknames", "KickMembers", "BanMembers", "ModerateMembers"]],
  ["Text Channel Permissions", ["SendMessages", "SendMessagesInThreads", "CreatePublicThreads", "CreatePrivateThreads", "EmbedLinks", "AttachFiles", "AddReactions", "UseExternalEmojis", "UseExternalStickers", "MentionEveryone", "ManageMessages", "PinMessages", "ManageThreads", "ReadMessageHistory", "SendTTSMessages", "SendVoiceMessages", "SendPolls"]],
  ["Voice Channel Permissions", ["Connect", "Speak", "Stream", "UseEmbeddedActivities", "UseSoundboard", "UseExternalSounds", "UseVAD", "PrioritySpeaker", "MuteMembers", "DeafenMembers", "MoveMembers", "SetVoiceChannelStatus"]],
  ["Apps Permissions", ["UseApplicationCommands", "UseExternalApps"]],
  ["Events Permissions", ["CreateEvents", "ManageEvents"]],
  ["Advanced Permissions", ["Administrator"]],
];
const PERM_LABEL: Record<string, string> = {
  ViewChannel: "View Channels", ManageGuild: "Manage Server", ManageGuildExpressions: "Manage Expressions", CreateGuildExpressions: "Create Expressions", ViewGuildInsights: "View Server Insights",
  CreateInstantInvite: "Create Invite", ModerateMembers: "Timeout Members", UseExternalEmojis: "Use External Emoji", MentionEveryone: "Mention @everyone, @here, and All Roles",
  SendTTSMessages: "Send Text-to-Speech Messages", UseEmbeddedActivities: "Use Activities", UseVAD: "Use Voice Activity", Stream: "Video", UseApplicationCommands: "Use Application Commands",
};
const permLabel = (k: string) => PERM_LABEL[k] ?? k.replace(/([a-z])([A-Z])/g, "$1 $2");
const SWATCHES = ["#1abc9c", "#2ecc71", "#3498db", "#9b59b6", "#e91e63", "#f1c40f", "#e67e22", "#e74c3c", "#95a5a6", "#607d8b", "#c99bb0", "#f2df7a"];

export function RolesPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const block = why(d, "manageRoles", "Manage Roles");
  const change = useChange(guildId);
  const ask = useConfirm();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<SRole | "new" | null>(null);
  const everyone = d.roles.find((r) => r.everyone);
  const list = d.roles.filter((r) => !r.everyone && (!q || r.name.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="ds-stack">
      <div className="ds-searchbar"><Search aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search roles" />{!block && <button type="button" className="ds-icon-btn" aria-label="Create a role" onClick={() => setOpen("new")}><Plus /></button>}</div>
      <p className="ds-text ds-center">Use roles to group your server members and assign permissions.</p>
      {block && <Missing text={block} />}
      {everyone && <Group><Row label="@everyone" sub="Default permissions for all server members" onClick={() => setOpen(everyone)} /></Group>}
      <Group title={`Roles — ${d.roles.length - 1}`}>
        {list.map((r) => (
          <Row key={r.id} label={<span className="ds-role"><i style={{ background: r.color ?? "#99aab5" }}>{r.icon ? <img src={r.icon} alt="" /> : r.emoji ? <b>{r.emoji}</b> : null}</i>{r.name}</span>}
            sub={`${r.members.toLocaleString()} Member${r.members === 1 ? "" : "s"}${r.managed ? " · managed by an integration" : ""}`} onClick={() => setOpen(r)} />
        ))}
      </Group>
      {open && <RoleSheet key={open === "new" ? "new" : open.id} r={open === "new" ? null : open} names={d.permissionNames} block={block} busy={change.isPending} onClose={() => setOpen(null)}
        onSave={(args) => change.mutate({ op: open === "new" ? "role.create" : "role.edit", args }, { onSuccess: () => setOpen(null) })}
        onDelete={(r) => ask.confirm(`Delete @${r.name}`, "Everyone who has it loses it. This can't be undone.", "Delete Role", () => change.mutate({ op: "role.delete", args: { role: r.id }, confirm: true }, { onSuccess: () => setOpen(null) }))} />}
      {ask.node}
    </div>
  );
}

function RoleSheet({ r, names, block, busy, onClose, onSave, onDelete }: {
  r: SRole | null; names: string[]; block: string | null; busy: boolean; onClose: () => void; onSave: (args: Record<string, unknown>) => void; onDelete: (r: SRole) => void;
}) {
  const [name, setName] = useState(r?.name ?? "new role");
  const [color, setColor] = useState(r?.color ?? "");
  const [hoist, setHoist] = useState(r?.hoist ?? false);
  const [mention, setMention] = useState(r?.mentionable ?? false);
  const [perms, setPerms] = useState<Set<string>>(new Set(r?.permissions ?? []));
  const locked = Boolean(block) || (r ? !r.editable && !r.everyone : false);
  const have = new Set(names);
  const save = () => {
    const args: Record<string, unknown> = r ? { role: r.id } : {};
    if (!r || (!r.everyone && name !== r.name)) args["name"] = name;
    if (!r?.everyone && (color || null) !== (r?.color ?? null)) args["color"] = color || "#000000";
    if (!r || hoist !== r.hoist) args["hoist"] = hoist;
    if (!r || mention !== r.mentionable) args["mentionable"] = mention;
    const now = [...perms].sort();
    if (!r || JSON.stringify(now) !== JSON.stringify([...r.permissions].sort())) args["permissions"] = now;
    if (r && Object.keys(args).length === 1) { toast.message("Nothing changed."); return; }
    onSave(args);
  };
  return (
    <Sheet title={r ? (r.everyone ? "@everyone" : `Edit Role — ${r.name}`) : "Create Role"} onClose={onClose} foot={<>
      {r && !r.everyone && <button type="button" className="ds-btn ds-btn-red ds-left" disabled={locked} onClick={() => onDelete(r)}><Trash2 /> Delete</button>}
      <button type="button" className="ds-btn ds-btn-ghost" onClick={onClose}>Cancel</button>
      <button type="button" className="ds-btn ds-btn-main" disabled={locked || busy || !name.trim()} onClick={save}>{r ? "Save" : "Create"}</button>
    </>}>
      {r && !r.editable && !r.everyone && <Missing text={r.managed ? "This role belongs to an integration (a bot or boosting), so Discord won't let anyone change it." : "This role is above yours or rival's, so it can't be changed from here."} />}
      {!r?.everyone && (
        <>
          <Field label="Role Name"><input className="ds-input" value={name} maxLength={100} disabled={locked} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Role Color">
            <div className="ds-swatches">
              <button type="button" className="ds-swatch ds-swatch-none" data-on={!color || undefined} aria-label="No colour" disabled={locked} onClick={() => setColor("")} />
              {SWATCHES.map((s) => <button key={s} type="button" className="ds-swatch" style={{ background: s }} data-on={color.toLowerCase() === s || undefined} aria-label={s} disabled={locked} onClick={() => setColor(s)} />)}
              <label className="ds-swatch ds-swatch-pick" aria-label="Pick any colour" style={color ? { background: color } : undefined}><input type="color" value={color || "#99aab5"} disabled={locked} onChange={(e) => setColor(e.target.value)} /></label>
            </div>
          </Field>
          <div className="ds-line"><span>Display role members separately from online members</span><Switch label="Display separately" on={hoist} disabled={locked} onChange={setHoist} /></div>
          <div className="ds-line"><span>Allow anyone to @mention this role</span><Switch label="Mentionable" on={mention} disabled={locked} onChange={setMention} /></div>
        </>
      )}
      {PERM_GROUPS.map(([title, keys]) => {
        const shown = keys.filter((k) => have.has(k));
        if (!shown.length) return null;
        return (
          <div key={title} className="ds-perms">
            <h5>{title}</h5>
            {shown.map((k) => (
              <div key={k} className="ds-line"><span>{permLabel(k)}</span><Switch label={permLabel(k)} on={perms.has(k)} disabled={locked}
                onChange={(on) => { const next = new Set(perms); if (on) next.add(k); else next.delete(k); setPerms(next); }} /></div>
            ))}
          </div>
        );
      })}
      <p className="ds-note">You can only give a role permissions you have yourself, and only the server owner can give Administrator from here.</p>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ Invites */

type Invite = { code: string; channel: string; channelName: string | null; uses: number; maxUses: number; expiresAt: string | null; temporary: boolean; inviter: SPerson | null; createdAt: string | null };

function Countdown({ to }: { to: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!to) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [to]);
  if (!to) return <b className="ds-green">Never</b>;
  let s = Math.max(0, Math.floor((new Date(to).getTime() - now) / 1000));
  const dd = Math.floor(s / 86400); s -= dd * 86400;
  const hh = Math.floor(s / 3600); s -= hh * 3600;
  const mm = Math.floor(s / 60); s -= mm * 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return <b className="ds-green">{two(dd)}:{two(hh)}:{two(mm)}:{two(s)}</b>;
}

export function InvitesPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const block = why(d, "manageGuild", "Manage Server");
  const q = usePart<{ items: Invite[] }>(guildId, "invites", !block);
  const change = useChange(guildId);
  const ask = useConfirm();
  if (block) return <Missing text={block.replace("change this", "see the invites")} />;
  const paused = Boolean(d.server.paused.invites);
  return (
    <div className="ds-stack">
      <Group>
        <div className="ds-line ds-line-pad">
          <span>Pause Invites<small>Invite links, embeds and the custom link stay visible, but new users can't join this server.</small></span>
          <button type="button" className="ds-check" data-on={paused || undefined} aria-pressed={paused} aria-label="Pause invites" disabled={change.isPending} onClick={() => change.mutate({ op: "pause", invites: !paused })} />
        </div>
      </Group>
      {q.isPending ? <p className="ds-loading">Loading…</p> : q.data?.items.length ? q.data.items.map((i) => {
        const ch = d.channels.find((c) => c.id === i.channel);
        const K = ch ? KIND[ch.type] : Hash;
        return (
          <div key={i.code} className="ds-invite">
            <div className="ds-invite-top">
              <b className="ds-invite-code">{i.code}</b>
              <div className="ds-invite-acts">
                <button type="button" className="ds-icon-btn" aria-label="Copy the link" onClick={() => copy(`https://discord.gg/${i.code}`)}><Copy /></button>
                <button type="button" className="ds-icon-btn" aria-label={`Delete ${i.code}`} onClick={() => ask.confirm(`Delete ${i.code}`, "The link stops working.", "Delete Invite", () => change.mutate({ op: "invite.delete", code: i.code, confirm: true }))}><Trash2 /></button>
              </div>
            </div>
            <p className="ds-invite-line"><K aria-hidden />{i.channelName ?? ch?.name ?? "deleted channel"}</p>
            <p className="ds-invite-line">Expires in: <Countdown to={i.expiresAt} /></p>
            <div className="ds-invite-foot">
              {i.inviter ? <span className="ds-person ds-person-2">{i.inviter.avatar ? <img src={i.inviter.avatar} alt="" /> : <i />}<span><b>{i.inviter.name}</b><small>{i.inviter.username}</small></span></span> : <span />}
              <b>Uses: {i.uses}{i.maxUses ? ` / ${i.maxUses}` : ""}</b>
            </div>
          </div>
        );
      }) : <p className="ds-text ds-center">No invites right now.</p>}
      {ask.node}
    </div>
  );
}

/* ------------------------------------------------------------------ Discord's AutoMod */

type Rule = { id: string; name: string; enabled: boolean; trigger: string; keywords: string[]; allow: string[]; regex: string[]; presets: number[]; mentionLimit: number | null };
const TRIGGER: Record<string, string> = { keyword: "Block custom words", spam: "Block suspected spam content", preset: "Block commonly flagged words", mentions: "Block mention spam", profile: "Block words in member profile names" };

export function AutomodPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const block = why(d, "manageGuild", "Manage Server");
  const q = usePart<{ items: Rule[] }>(guildId, "automod", !block);
  const change = useChange(guildId);
  const ask = useConfirm();
  const [edit, setEdit] = useState<{ id: string; keywords: string; allow: string } | null>(null);
  if (block) return <Missing text={block.replace("change this", "see AutoMod")} />;
  return (
    <div className="ds-stack">
      <p className="ds-text">Discord's own AutoMod rules for this server. rival's AutoMod, with its own filters, is under Moderation → Auto moderation in the dashboard's settings.</p>
      {q.isPending ? <p className="ds-loading">Loading…</p> : q.data?.items.length ? q.data.items.map((r) => (
        <Group key={r.id} title={TRIGGER[r.trigger] ?? r.trigger}>
          <Row label={r.name} sub={r.trigger === "keyword" ? `${r.keywords.length} word${r.keywords.length === 1 ? "" : "s"}${r.allow.length ? ` · ${r.allow.length} allowed` : ""}` : r.trigger === "mentions" ? `More than ${r.mentionLimit ?? "?"} mentions` : undefined}
            right={<Switch label={`${r.name} on`} on={r.enabled} disabled={change.isPending} onChange={(v) => change.mutate({ op: "automod.edit", id: r.id, enabled: v })} />} />
          {r.trigger === "keyword" && <Row label="Edit words" onClick={() => setEdit({ id: r.id, keywords: r.keywords.join("\n"), allow: r.allow.join("\n") })} />}
          <Row label="Delete rule" danger onClick={() => ask.confirm(`Delete ${r.name}`, "Discord stops checking messages for it.", "Delete Rule", () => change.mutate({ op: "automod.delete", id: r.id, confirm: true }))} />
        </Group>
      )) : <p className="ds-text ds-center">No Discord AutoMod rules here. Make them in Discord (Server Settings → AutoMod).</p>}
      {edit && (
        <Sheet title="Edit words" onClose={() => setEdit(null)} foot={<>
          <button type="button" className="ds-btn ds-btn-ghost" onClick={() => setEdit(null)}>Cancel</button>
          <button type="button" className="ds-btn ds-btn-main" disabled={change.isPending} onClick={() => change.mutate({ op: "automod.edit", id: edit.id, keywords: edit.keywords, allow: edit.allow }, { onSuccess: () => setEdit(null) })}>Save</button>
        </>}>
          <Field label="Blocked words" hint="One a line. * matches anything, like Discord: *word*"><textarea className="ds-input ds-area ds-tall" value={edit.keywords} onChange={(e) => setEdit({ ...edit, keywords: e.target.value })} /></Field>
          <Field label="Allowed words" hint="One a line: these never trigger the rule."><textarea className="ds-input ds-area" value={edit.allow} onChange={(e) => setEdit({ ...edit, allow: e.target.value })} /></Field>
        </Sheet>
      )}
      {ask.node}
    </div>
  );
}

/* ------------------------------------------------------------------ Audit Log */

type Entry = { id: string; at: string | null; action: string; words: string; by: SPerson | null; target: string | null; reason: string | null; changes: { key: string; old: string | null; new: string | null }[] };

export function AuditPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const block = why(d, "viewAuditLog", "View Audit Log");
  const q = usePart<{ items: Entry[] }>(guildId, "audit", !block);
  const [open, setOpen] = useState<string | null>(null);
  const [who, setWho] = useState("");
  const people = useMemo(() => [...new Map((q.data?.items ?? []).filter((e) => e.by).map((e) => [e.by!.id, e.by!])).values()], [q.data]);
  if (block) return <Missing text={block.replace("change this", "read the audit log")} />;
  const items = (q.data?.items ?? []).filter((e) => !who || e.by?.id === who);
  return (
    <div className="ds-stack">
      {people.length > 1 && (
        <select className="ds-input" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Filter by person"><option value="">All people</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      )}
      {q.isPending ? <p className="ds-loading">Loading…</p> : items.length ? (
        <Group>
          {items.map((e) => (
            <button key={e.id} type="button" className="ds-audit" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)}>
              {e.by?.avatar ? <img src={e.by.avatar} alt="" /> : <i />}
              <span className="ds-row-main">
                <span className="ds-row-label"><b>{e.by?.name ?? "Someone"}</b> {e.words}{e.target ? <> <b>{e.target}</b></> : null}</span>
                <span className="ds-row-sub">{ago(e.at)}{e.reason ? ` · ${e.reason}` : ""}</span>
                {open === e.id && e.changes.length > 0 && (
                  <span className="ds-audit-changes">{e.changes.map((c, i) => <span key={i}><code>{c.key}</code> {c.old ?? "—"} → {c.new ?? "—"}</span>)}</span>
                )}
              </span>
            </button>
          ))}
        </Group>
      ) : <p className="ds-text ds-center">Nothing in the audit log.</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ Bans */

type Ban = { user: SPerson | null; reason: string | null };

export function BansPage({ guildId, d }: { guildId: string; d: ServerData }) {
  const block = why(d, "banMembers", "Ban Members");
  const q = usePart<{ items: Ban[] }>(guildId, "bans", !block);
  const change = useChange(guildId);
  const ask = useConfirm();
  const [s, setS] = useState("");
  const [open, setOpen] = useState<Ban | null>(null);
  if (block) return <Missing text={block.replace("change this", "see the bans")} />;
  const items = (q.data?.items ?? []).filter((b) => !s || `${b.user?.name} ${b.user?.username} ${b.user?.id}`.toLowerCase().includes(s.toLowerCase()));
  return (
    <div className="ds-stack">
      <div className="ds-searchbar"><Search aria-hidden /><input value={s} onChange={(e) => setS(e.target.value)} placeholder="Search" aria-label="Search bans" /></div>
      {q.isPending ? <p className="ds-loading">Loading…</p> : items.length ? (
        <Group title={`${q.data?.items.length ?? 0} Ban${q.data?.items.length === 1 ? "" : "s"}`}>
          {items.map((b) => (
            <Row key={b.user?.id} label={<span className="ds-person ds-person-2">{b.user?.avatar ? <img src={b.user.avatar} alt="" /> : <i />}<span><b>{b.user?.name}</b><small>{b.user?.username}</small></span></span>} onClick={() => setOpen(b)} />
          ))}
        </Group>
      ) : <p className="ds-text ds-center">{s ? "Nobody matches." : "Nobody is banned."}</p>}
      {open && (
        <Sheet title={open.user?.name ?? "Banned"} onClose={() => setOpen(null)} foot={<>
          <button type="button" className="ds-btn ds-btn-ghost" onClick={() => setOpen(null)}>Close</button>
          <button type="button" className="ds-btn ds-btn-red" onClick={() => { const b = open; setOpen(null); ask.confirm(`Revoke the ban on ${b.user?.name}`, "They can join again with an invite.", "Revoke Ban", () => change.mutate({ op: "member.unban", args: { user: b.user?.id }, confirm: true })); }}>Revoke Ban</button>
        </>}>
          <p className="ds-text"><b>@{open.user?.username}</b> · <span className="ds-mono">{open.user?.id}</span></p>
          <Field label="Reason"><p className="ds-text">{open.reason ?? "No reason given."}</p></Field>
        </Sheet>
      )}
      {ask.node}
    </div>
  );
}

