/**
 * Dashboard pages for the bot's newer features (hesis, 19:35 on 2026-12-03: "update the dashboard to include all our new
 * features"): the shop's items and orders, the swear jar's leaderboard, and who may use the dashboard. Each reads and
 * writes through the bot (its modules/dashboard/server.js: shop/items, shop/orders, swearjar/top, access), which checks
 * everything; these pages only show what it answers. The shop's and swear jar's settings are ordinary module sections
 * in modules.tsx, with these as extra tabs.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, ShieldCheck, ShoppingBag, Trash2, UserX } from "lucide-react";
import { toast } from "sonner";
import { botApi } from "@/lib/bot-api";
import { Empty, Panel } from "@/components/g";
import { ChannelSelect, IdPicker, Loading, PageHead, Problem, SaveFoot, useBotGuild } from "./kit";

/* ------------------------------------------------------------------ shop items */

type Item = { id: number; name: string; price: string; tagline: string | null; includes: string[] };

export function ShopItems({ guildId }: { guildId: string }) {
  const qc = useQueryClient();
  const key = ["shop-items", guildId];
  const items = useQuery({ queryKey: key, queryFn: () => botApi<{ items: Item[]; max: number }>(`guilds/${guildId}/shop/items`) });
  const [draft, setDraft] = useState({ name: "", price: "", tagline: "", includes: "" });
  const add = useMutation({
    mutationFn: () => botApi(`guilds/${guildId}/shop/items`, { method: "POST", body: { ...draft, includes: draft.includes.split(/\n|,/).map((x) => x.trim()).filter(Boolean) } }),
    onSuccess: () => { setDraft({ name: "", price: "", tagline: "", includes: "" }); toast.success("Added to the shop. Post it again in Discord with `shop post` to update it there."); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: number) => botApi(`guilds/${guildId}/shop/items/${id}`, { method: "DELETE" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: key }),
    onError: (e: Error) => toast.error(e.message),
  });
  if (items.isPending) return <Loading />;
  if (items.error) return <Problem error={items.error} onRetry={() => void items.refetch()} />;
  const list = items.data.items;
  const full = list.length >= items.data.max;
  return (
    <div className="ex">
      <Panel>
        {list.length ? list.map((item) => (
          <div key={item.id} className="g-list-item ex-item">
            <span className="g-tile g-tile-sm g-tile-mute"><ShoppingBag /></span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2"><b className="truncate text-[15px] font-medium">{item.name}</b><span className="ex-price">{item.price}</span></div>
              {item.tagline && <div className="mt-0.5 text-[14px] text-[#9a9aa0]">{item.tagline}</div>}
              {item.includes.length > 0 && <div className="ex-tags">{item.includes.map((x) => <span key={x}>{x}</span>)}</div>}
            </div>
            <button type="button" className="ex-icon" aria-label={`Remove ${item.name}`} disabled={remove.isPending} onClick={() => remove.mutate(item.id)}><Trash2 /></button>
          </div>
        )) : <Empty icon={ShoppingBag} title="Nothing in the shop yet" text="Add your first item below, then post the shop in Discord with `shop post #channel`." />}
      </Panel>
      <form className="ex-form" onSubmit={(e) => { e.preventDefault(); if (!full) add.mutate(); }}>
        <p className="ex-form-title">Add an item <span>{list.length} / {items.data.max}</span></p>
        <div className="ex-row">
          <input className="ex-input" value={draft.name} maxLength={80} placeholder="Name, e.g. Simple bundle" onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-label="Item name" />
          <input className="ex-input ex-input-sm" value={draft.price} maxLength={60} placeholder="Price, e.g. 25€" onChange={(e) => setDraft({ ...draft, price: e.target.value })} aria-label="Price" />
        </div>
        <input className="ex-input" value={draft.tagline} maxLength={120} placeholder="One line about it (optional)" onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} aria-label="Tagline" />
        <textarea className="ex-input ex-area" value={draft.includes} placeholder={"What's included, one per line (optional)\nticket system\nqueue system"} onChange={(e) => setDraft({ ...draft, includes: e.target.value })} aria-label="What's included" />
        <button type="submit" className="ex-btn" disabled={full || add.isPending || !draft.name.trim() || !draft.price.trim()}><Plus /> {full ? "The shop is full" : add.isPending ? "Adding…" : "Add item"}</button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ shop orders */

type Order = { number: number; item: string; quantity: string; customer: string; customerName: string | null; paid: boolean; fastpass: boolean; status: string; at: string };
const STATUS: Record<string, string> = { new: "Noted", noted: "Noted", working: "Working on it", completed: "Completed" };

export function ShopOrders({ guildId }: { guildId: string }) {
  const orders = useQuery({ queryKey: ["shop-orders", guildId], queryFn: () => botApi<{ orders: Order[] }>(`guilds/${guildId}/shop/orders`), refetchInterval: 30_000 });
  if (orders.isPending) return <Loading />;
  if (orders.error) return <Problem error={orders.error} onRetry={() => void orders.refetch()} />;
  return (
    <Panel>
      {orders.data.orders.length ? orders.data.orders.map((o) => (
        <div key={o.number} className="g-list-item ex-item">
          <span className="ex-num">#{o.number}</span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-medium">{o.item}{o.quantity !== "1" ? ` × ${o.quantity}` : ""}</div>
            <div className="mt-0.5 text-[13.5px] text-[#9a9aa0]">{o.customerName ?? "Someone who left"} · {new Date(o.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}{o.fastpass ? " · Fast pass" : ""}</div>
          </div>
          <span className="ex-pill" data-paid={o.paid || undefined}>{o.paid ? "Paid" : "Unpaid"}</span>
          <span className="ex-pill" data-status={o.status}>{STATUS[o.status] ?? o.status}</span>
        </div>
      )) : <Empty icon={ShoppingBag} title="No orders yet" text="Orders placed from the shop's menu in Discord show up here, newest first. Mark them noted, working on it or completed from the order card in your queue channel." />}
    </Panel>
  );
}

/* ------------------------------------------------------------------ swear jar */

type Swearer = { id: string; name: string | null; avatar: string | null; count: number };

export function SwearTop({ guildId }: { guildId: string }) {
  const top = useQuery({ queryKey: ["swear-top", guildId], queryFn: () => botApi<{ top: Swearer[] }>(`guilds/${guildId}/swearjar/top`), refetchInterval: 60_000 });
  if (top.isPending) return <Loading />;
  if (top.error) return <Problem error={top.error} onRetry={() => void top.refetch()} />;
  return (
    <Panel>
      {top.data.top.length ? top.data.top.map((s, i) => (
        <div key={s.id} className="g-list-item ex-item">
          <span className="ex-num">{i + 1}</span>
          {s.avatar ? <img src={s.avatar} alt="" className="ex-ava" /> : <span className="ex-ava ex-ava-none" />}
          <div className="min-w-0 flex-1 truncate text-[15px] font-medium">{s.name ?? "Someone who left"}</div>
          <span className="ex-count">{s.count.toLocaleString("en-GB")}</span>
        </div>
      )) : <Empty icon={ShoppingBag} title="Nobody has sworn yet" text="Impressive. The full board is `swear leaderboard` in Discord." />}
    </Panel>
  );
}

/* ------------------------------------------------------------------ dashboard access */

export function AccessPage({ id }: { id: string }) {
  const qc = useQueryClient();
  const guild = useBotGuild(id);
  const access = useQuery({ queryKey: ["access", id], queryFn: () => botApi<{ roles: string[]; owner: boolean; max: number }>(`guilds/${id}/access`) });
  const [draft, setDraft] = useState<string[] | null>(null);
  const roles = draft ?? access.data?.roles ?? [];
  const save = useMutation({
    mutationFn: () => botApi<{ roles: string[] }>(`guilds/${id}/access`, { method: "PUT", body: { roles } }),
    onSuccess: (r) => { qc.setQueryData(["access", id], (old: object | undefined) => ({ ...(old ?? {}), roles: r.roles })); setDraft(null); toast.success("Saved. People with these roles can open this server's dashboard now."); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div>
      <PageHead title="Dashboard access" desc="Let staff roles use this dashboard without Manage Server. Only the server owner can change this." />
      {access.isPending ? <Loading /> : access.error ? <Problem error={access.error} onRetry={() => void access.refetch()} /> : (
        <>
          <Panel>
            <div className="ex-access">
              <span className="g-tile g-tile-sm g-tile-mute"><ShieldCheck /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium">Roles that can use the dashboard</p>
                <p className="mt-1 text-[14px] text-[#9a9aa0]">The owner and anyone with Manage Server can always get in. Up to {access.data.max} roles. Same as <code>customise dashboard add @role</code> in Discord.</p>
                <div className="mt-4">
                  {access.data.owner
                    ? <IdPicker guild={guild.data} value={roles} onChange={(v) => setDraft(v.slice(0, access.data.max))} kind="roles" />
                    : <p className="text-[14px] text-[#c9c9ce]">{roles.length ? `${roles.length} role${roles.length === 1 ? "" : "s"} can get in.` : "Only the owner and people with Manage Server."} Ask the server owner to change it.</p>}
                </div>
              </div>
            </div>
          </Panel>
          {access.data.owner && <SaveFoot dirty={draft !== null} saving={save.isPending} onDiscard={() => setDraft(null)} onSave={() => save.mutate()} />}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Roblox binds (the bot's modules/roverify) */

type BindType = "rank" | "group" | "guest" | "asset" | "pass" | "badge" | "custom";
type RobloxBind = { id: string; type: BindType; groupId?: string; targetId?: string; code?: string; min: number; max: number; roles: string[]; prefix: string | null; priority: number; nickname: string | null };
type RobloxGroup = { id: string; name: string; roles: { id: string; name: string; rank: number }[] };
const BIND_KINDS: [BindType, string][] = [
  ["rank", "A group rank"], ["group", "Anyone in a group"], ["guest", "Not in a group"],
  ["asset", "Owns an item"], ["pass", "Owns a gamepass"], ["badge", "Has a badge"], ["custom", "A condition"],
];
const ITEM_WORD: Partial<Record<BindType, string>> = { asset: "Item", pass: "Gamepass", badge: "Badge" };
/** The functions a condition can use (the bot's modules/roverify/custom.js). */
const CONDITION_HELP = "IsInGroup(group), GetRank(group), HasRank(group, rank), HasAsset(id), HasGamepass(id), HasBadge(id), HasRole(Discord role ID), IsUser(Roblox ID), AccountAge, with and, or, not, brackets and == != > >= < <=.";
/** An ID typed straight, or taken from a roblox.com link (catalog, game-pass, badges). */
const idFrom = (raw: string) => raw.match(/(?:catalog|library|game-pass|badges|bundles)\/(\d+)/)?.[1] ?? (/^\d{1,19}$/.test(raw.trim()) ? raw.trim() : "");

/**
 * Which Roblox groups, ranks, items, badges or conditions give which roles (the dashboard's Roblox page,
 * 2026-12-04). The list is saved whole (PUT guilds/:id/roblox/binds); the bot checks every bind. A group's ranks
 * are looked up from its ID (GET guilds/:id/roblox/group?id=) so the rank can be picked by name.
 */
export function RobloxBinds({ guildId }: { guildId: string }) {
  const qc = useQueryClient();
  const key = ["roblox-binds", guildId];
  const guild = useBotGuild(guildId);
  const data = useQuery({ queryKey: key, queryFn: () => botApi<{ binds: RobloxBind[]; groups: Record<string, RobloxGroup>; items?: Record<string, string>; max: number }>(`guilds/${guildId}/roblox/binds`) });
  const [type, setType] = useState<BindType>("rank");
  const [groupId, setGroupId] = useState("");
  const [group, setGroup] = useState<RobloxGroup | null>(null);
  const [target, setTarget] = useState("");
  const [code, setCode] = useState("");
  const [min, setMin] = useState<number | null>(null);
  const [max, setMax] = useState<number | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [prefix, setPrefix] = useState("");
  const look = useMutation({
    mutationFn: () => botApi<RobloxGroup>(`guilds/${guildId}/roblox/group?id=${encodeURIComponent(groupId.trim())}`),
    onSuccess: (g) => { setGroup(g); setMin(g.roles.find((r) => r.rank > 0)?.rank ?? null); setMax(null); },
    onError: (e: Error) => { setGroup(null); toast.error(e.message); },
  });
  const save = useMutation({
    mutationFn: (binds: RobloxBind[]) => botApi(`guilds/${guildId}/roblox/binds`, { method: "PUT", body: { binds } }),
    onSuccess: () => { toast.success("Saved. People get it on their next /update."); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (data.isPending) return <Loading />;
  if (data.error) return <Problem error={data.error} onRetry={() => void data.refetch()} />;
  const binds = data.data.binds;
  const items = data.data.items ?? {};
  const groups = { ...data.data.groups, ...(group ? { [group.id]: group } : {}) };
  const roleName = (id: string) => guild.data?.roles.find((r) => r.id === id)?.name ?? "Unknown role";
  const rankName = (g: RobloxGroup | undefined, n: number) => g?.roles.find((r) => r.rank === n)?.name;
  const title = (b: RobloxBind) => {
    if (b.type === "custom") return "Condition";
    const word = ITEM_WORD[b.type];
    if (word) return items[`${b.type}:${b.targetId}`] ?? `${word} ${b.targetId}`;
    return groups[b.groupId ?? ""]?.name ?? `Group ${b.groupId}`;
  };
  const describe = (b: RobloxBind) => {
    const g = groups[b.groupId ?? ""];
    switch (b.type) {
      case "group": return "Any rank";
      case "guest": return "Not in the group";
      case "asset": return "Owns this item";
      case "pass": return "Owns this gamepass";
      case "badge": return "Has this badge";
      case "custom": return "";
      default: return b.min === b.max ? `Rank ${b.min}${rankName(g, b.min) ? ` · ${rankName(g, b.min)}` : ""}` : `Ranks ${b.min} to ${b.max}`;
    }
  };
  const groupKind = type === "rank" || type === "group" || type === "guest";
  const full = binds.length >= data.data.max;
  const ready = roles.length > 0 && (groupKind ? Boolean(group) && (type !== "rank" || min !== null) : type === "custom" ? code.trim().length > 0 : Boolean(idFrom(target)));
  const reset = () => { setRoles([]); setPrefix(""); setMax(null); setTarget(""); setCode(""); };
  const add = () => {
    if (!ready) return;
    const common = { id: "", type, roles, prefix: prefix.trim() || null, nickname: null };
    let bind: RobloxBind;
    if (groupKind && group) {
      const lo = type === "rank" ? Math.min(min!, max ?? min!) : 1;
      const hi = type === "rank" ? Math.max(min!, max ?? min!) : 255;
      bind = { ...common, groupId: group.id, min: lo, max: hi, priority: type === "rank" ? hi : 0 };
    } else if (type === "custom") bind = { ...common, code: code.trim(), min: 0, max: 0, priority: 0 };
    else bind = { ...common, targetId: idFrom(target), min: 0, max: 0, priority: 0 };
    save.mutate([...binds, bind], { onSuccess: reset });
  };
  return (
    <div className="ex">
      <Panel>
        {binds.length ? binds.map((b) => (
          <div key={b.id} className="g-list-item ex-item">
            <span className="g-tile g-tile-sm g-tile-mute"><ShieldCheck /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2"><b className="truncate text-[15px] font-medium">{title(b)}</b>{describe(b) && <span className="ex-price">{describe(b)}</span>}</div>
              {b.type === "custom" && <code className="ex-code">{b.code}</code>}
              <div className="ex-tags">{b.roles.map((r) => <span key={r}>@{roleName(r)}</span>)}{b.prefix && <span>[{b.prefix}]</span>}</div>
            </div>
            <button type="button" className="ex-icon" aria-label="Remove this bind" disabled={save.isPending} onClick={() => save.mutate(binds.filter((x) => x.id !== b.id))}><Trash2 /></button>
          </div>
        )) : <Empty icon={ShieldCheck} title="No binds yet" text="A bind gives Discord roles to people by their Roblox group or rank, an item, a badge or a condition. Add the first one below." />}
      </Panel>
      <form className="ex-form" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <p className="ex-form-title">Add a bind <span>{binds.length} / {data.data.max}</span></p>
        <div className={groupKind ? "ex-row ex-row-3" : "ex-row"}>
          <select className="ex-input" value={type} onChange={(e) => setType(e.target.value as BindType)} aria-label="Kind of bind">
            {BIND_KINDS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
          {groupKind && (
            <>
              <input className="ex-input" value={groupId} inputMode="numeric" maxLength={19} placeholder="Roblox group ID" onChange={(e) => { setGroupId(e.target.value.replace(/\D/g, "")); setGroup(null); }} aria-label="Roblox group ID" />
              <button type="button" className="ex-btn" disabled={!groupId || look.isPending} onClick={() => look.mutate()}>{look.isPending ? "…" : "Find"}</button>
            </>
          )}
        </div>
        {groupKind && group && (
          <>
            <p className="ex-note">{group.name}</p>
            {type === "rank" && (
              <div className="ex-row">
                <select className="ex-input" value={min ?? ""} onChange={(e) => setMin(Number(e.target.value))} aria-label="Rank">
                  {group.roles.map((r) => <option key={r.id} value={r.rank}>{r.rank} · {r.name}</option>)}
                </select>
                <select className="ex-input" value={max ?? ""} onChange={(e) => setMax(e.target.value ? Number(e.target.value) : null)} aria-label="Up to rank">
                  <option value="">Only this rank</option>
                  {group.roles.filter((r) => min === null || r.rank > min).map((r) => <option key={r.id} value={r.rank}>up to {r.rank} · {r.name}</option>)}
                </select>
              </div>
            )}
          </>
        )}
        {ITEM_WORD[type] && (
          <>
            <input className="ex-input" value={target} maxLength={200} placeholder={`${ITEM_WORD[type]} ID, or its roblox.com link`} onChange={(e) => setTarget(e.target.value)} aria-label={`${ITEM_WORD[type]} ID`} />
            {type !== "badge" && <p className="ex-note">Roblox only shows what someone owns when their inventory is public. People with a private one are told to open it.</p>}
          </>
        )}
        {type === "custom" && (
          <>
            <textarea className="ex-input ex-area" value={code} maxLength={400} placeholder="IsInGroup(964829128) and GetRank(964829128) >= 50" onChange={(e) => setCode(e.target.value)} aria-label="Condition" spellCheck={false} />
            <p className="ex-note">{CONDITION_HELP}</p>
          </>
        )}
        {(!groupKind || group) && (
          <>
            <IdPicker guild={guild.data} value={roles} onChange={setRoles} kind="roles" />
            <input className="ex-input" value={prefix} maxLength={16} placeholder="Nickname prefix, e.g. OF-9 (optional)" onChange={(e) => setPrefix(e.target.value)} aria-label="Nickname prefix" />
          </>
        )}
        <button type="submit" className="ex-btn" disabled={full || !ready || save.isPending}><Plus /> {full ? "That's the most binds a server can have" : save.isPending ? "Saving…" : "Add bind"}</button>
      </form>
      <UpdateEveryone guildId={guildId} />
    </div>
  );
}

type UpdateJob = { total: number; done: number; linked: number; changed: number; kicked: number; failed: number; startedAt: number };
/** Starts the bot's update-everyone run (POST guilds/:id/roblox/updateall) and shows how far it got while it runs. */
function UpdateEveryone({ guildId }: { guildId: string }) {
  const key = ["roblox-updateall", guildId];
  const qc = useQueryClient();
  const status = useQuery({
    queryKey: key,
    queryFn: () => botApi<{ job: UpdateJob | null }>(`guilds/${guildId}/roblox/updateall`),
    refetchInterval: (q) => (q.state.data?.job ? 5000 : false),
  });
  const start = useMutation({
    mutationFn: () => botApi(`guilds/${guildId}/roblox/updateall`, { method: "POST", body: {} }),
    onSuccess: () => { toast.success("Updating everyone. It goes one member at a time."); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const stop = useMutation({
    mutationFn: () => botApi(`guilds/${guildId}/roblox/updateall`, { method: "DELETE" }),
    onSuccess: () => { toast.success("Stopping after the member it's on."); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const job = status.data?.job ?? null;
  const pct = job?.total ? Math.floor((job.done / job.total) * 100) : 0;
  return (
    <div className="ex-form">
      <p className="ex-form-title">Update everyone {job && <span>{job.total ? `${pct}%` : "Starting…"}</span>}</p>
      {job ? (
        <>
          <div className="ex-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
          <p className="ex-note">{job.done} of {job.total || "…"} checked · {job.linked} linked · {job.changed} changed{job.kicked ? ` · ${job.kicked} removed by the deny list` : ""}{job.failed ? ` · ${job.failed} couldn't be updated` : ""}.</p>
          <button type="button" className="ex-btn ex-btn-quiet" disabled={stop.isPending} onClick={() => stop.mutate()}>{stop.isPending ? "Stopping…" : "Stop"}</button>
        </>
      ) : (
        <>
          <p className="ex-note">Gives every member the roles and nickname their Roblox account earns now, after you change binds. rival goes one member at a time so Discord and Roblox keep up, so a big server takes a while. Three runs an hour.</p>
          <button type="button" className="ex-btn" disabled={start.isPending} onClick={() => start.mutate()}>{start.isPending ? "Starting…" : "Update everyone"}</button>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Roblox deny list */

type DenyEntry = { id: string; type: "user" | "group" | "custom"; targetId?: string; name?: string | null; code?: string; reason: string | null };
/** Roblox accounts, groups or conditions that get no roles here (PUT guilds/:id/roblox/denylist, saved whole). */
export function RobloxDeny({ guildId }: { guildId: string }) {
  const qc = useQueryClient();
  const key = ["roblox-deny", guildId];
  const data = useQuery({ queryKey: key, queryFn: () => botApi<{ entries: DenyEntry[]; action: string; max: number }>(`guilds/${guildId}/roblox/denylist`) });
  const [type, setType] = useState<DenyEntry["type"]>("user");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const save = useMutation({
    mutationFn: (entries: Partial<DenyEntry>[]) => botApi(`guilds/${guildId}/roblox/denylist`, { method: "PUT", body: { entries } }),
    onSuccess: () => { toast.success("Saved. It counts from each person's next update."); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (data.isPending) return <Loading />;
  if (data.error) return <Problem error={data.error} onRetry={() => void data.refetch()} />;
  const entries = data.data.entries;
  const full = entries.length >= data.data.max;
  const label = (d: DenyEntry) => (d.type === "custom" ? "Condition" : d.type === "user" ? (d.name ?? `Roblox ${d.targetId}`) : (d.name ?? `Group ${d.targetId}`));
  const add = () => {
    const v = value.trim();
    if (!v) return;
    const entry: Partial<DenyEntry> = type === "custom" ? { type, code: v, reason: reason.trim() || null } : { type, targetId: v.replace(/^@/, ""), reason: reason.trim() || null };
    save.mutate([...entries, entry], { onSuccess: () => { setValue(""); setReason(""); } });
  };
  const action = data.data.action === "ban" ? "banned" : data.data.action === "kick" ? "kicked" : null;
  return (
    <div className="ex">
      <p className="ex-note">People on the deny list get no roles here, only the unverified role{action ? `, and they are ${action} when they're updated` : ""}. Change what happens under Settings.</p>
      <Panel>
        {entries.length ? entries.map((d) => (
          <div key={d.id} className="g-list-item ex-item">
            <span className="g-tile g-tile-sm g-tile-mute"><UserX /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2"><b className="truncate text-[15px] font-medium">{label(d)}</b><span className="ex-price">{d.type === "user" ? "Roblox account" : d.type === "group" ? "Everyone in the group" : ""}</span></div>
              {d.type === "custom" && <code className="ex-code">{d.code}</code>}
              {d.reason && <p className="ex-note">{d.reason}</p>}
            </div>
            <button type="button" className="ex-icon" aria-label="Take this off the deny list" disabled={save.isPending} onClick={() => save.mutate(entries.filter((x) => x.id !== d.id))}><Trash2 /></button>
          </div>
        )) : <Empty icon={UserX} title="Nobody on the deny list" text="Add a Roblox account, a group, or a condition like AccountAge < 7." />}
      </Panel>
      <form className="ex-form" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <p className="ex-form-title">Add to the deny list <span>{entries.length} / {data.data.max}</span></p>
        <div className="ex-row ex-row-deny">
          <select className="ex-input" value={type} onChange={(e) => { setType(e.target.value as DenyEntry["type"]); setValue(""); }} aria-label="What to deny">
            <option value="user">A Roblox account</option>
            <option value="group">Everyone in a group</option>
            <option value="custom">A condition</option>
          </select>
          {type !== "custom" && <input className="ex-input" value={value} maxLength={type === "user" ? 21 : 19} inputMode={type === "group" ? "numeric" : "text"} placeholder={type === "user" ? "Roblox username" : "Roblox group ID"} onChange={(e) => setValue(type === "group" ? e.target.value.replace(/\D/g, "") : e.target.value)} aria-label={type === "user" ? "Roblox username" : "Roblox group ID"} />}
        </div>
        {type === "custom" && (
          <>
            <textarea className="ex-input ex-area" value={value} maxLength={400} placeholder="AccountAge < 7" onChange={(e) => setValue(e.target.value)} aria-label="Condition" spellCheck={false} />
            <p className="ex-note">{CONDITION_HELP}</p>
          </>
        )}
        <input className="ex-input" value={reason} maxLength={200} placeholder="Reason (optional)" onChange={(e) => setReason(e.target.value)} aria-label="Reason" />
        <button type="submit" className="ex-btn" disabled={full || !value.trim() || save.isPending}><Plus /> {full ? "The deny list is full" : save.isPending ? "Saving…" : "Add"}</button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ roblox verify panel */

type PanelFields = { title: string | null; text: string | null; color: string | null; image: string | null; helpUrl: string | null; channelId: string | null; messageId: string | null };
type PanelLook = { title: string; text: string; color: string; image: string | null; helpUrl: string | null };

/** **bold** and line breaks, the way Discord shows the panel's text. Nothing else is turned into markup. */
function discordText(text: string) {
  return text.split("\n").map((line, i) => (
    <span key={i}>{line.split(/(\*\*[^*]+\*\*)/g).map((part, j) => (part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <b key={j}>{part.slice(2, -2)}</b> : part))}<br /></span>
  ));
}

/**
 * The verify panel (bot: modules/roverify/panel.js; hesis, 2026-12-05, with RoWifi's and Bloxlink's as examples): its
 * title, text, colour, picture and Need help? link, drawn as Discord will show it, and a channel to post it in.
 * Saving edits the posted one in place.
 */
export function RobloxPanel({ guildId }: { guildId: string }) {
  const qc = useQueryClient();
  const key = ["roblox-panel", guildId];
  const guild = useBotGuild(guildId);
  const data = useQuery({ queryKey: key, queryFn: () => botApi<{ panel: PanelFields; look: PanelLook; defaults: { title: string; text: string; color: string } }>(`guilds/${guildId}/roblox/panel`) });
  const [draft, setDraft] = useState<Partial<PanelFields> | null>(null);
  const [channel, setChannel] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (body: Partial<PanelFields>) => botApi<{ edited: boolean }>(`guilds/${guildId}/roblox/panel`, { method: "PUT", body }),
    onSuccess: (r) => { toast.success(r.edited ? "Saved. The posted panel is updated." : "Saved."); setDraft(null); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const post = useMutation({
    mutationFn: () => botApi<{ url: string }>(`guilds/${guildId}/roblox/panel`, { method: "POST", body: { channelId: channel } }),
    onSuccess: () => { toast.success("Posted."); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (data.isPending) return <Loading />;
  if (data.error) return <Problem error={data.error} onRetry={() => void data.refetch()} />;
  const saved = data.data.panel;
  const d = data.data.defaults;
  const val = (k: keyof PanelFields) => (draft && k in draft ? draft[k] : saved[k]) ?? "";
  const set = (k: keyof PanelFields, v: string) => setDraft((was) => ({ ...(was ?? {}), [k]: v }));
  const color = /^[0-9a-f]{6}$/i.test(String(val("color")).replace("#", "")) ? String(val("color")).replace("#", "") : d.color;
  const look = { title: String(val("title")) || d.title, text: String(val("text")) || d.text, image: /^https:\/\//.test(String(val("image"))) ? String(val("image")) : null, help: /^https:\/\//.test(String(val("helpUrl"))) };
  const posted = saved.channelId ? guild.data?.channels.find((c) => c.id === saved.channelId) : null;
  return (
    <div className="ex">
      <p className="ex-note">A message for your verify channel. Members press Link Account to link their Roblox account on rival.cx, then Update Roles to get their roles; only they see the answer. Saving changes the posted panel too.</p>
      <div className="vp-preview" aria-label="Preview">
        <div className="vp-embed" style={{ borderLeftColor: `#${color}` }}>
          <b className="vp-title">{look.title}</b>
          <div className="vp-text">{discordText(look.text)}</div>
          {look.image && <img className="vp-image" src={look.image} alt="" />}
        </div>
        <div className="vp-buttons"><span className="vp-btn">Link Account ↗</span><span className="vp-btn vp-blue">Update Roles</span>{look.help && <span className="vp-btn">Need help? ↗</span>}</div>
      </div>
      <Panel>
        <div className="ex-form vp-form">
          <label>Title<input className="g-input" maxLength={256} value={String(val("title"))} placeholder={d.title} onChange={(e) => set("title", e.target.value)} /></label>
          <label>Text<textarea className="g-area" maxLength={4000} rows={7} value={String(val("text"))} placeholder={d.text} onChange={(e) => set("text", e.target.value)} /></label>
          <label>Colour<span className="vp-colour"><input type="color" value={`#${color}`} onChange={(e) => set("color", e.target.value.slice(1).toUpperCase())} aria-label="Pick a colour" /><input className="g-input" maxLength={7} value={`#${color}`} onChange={(e) => set("color", e.target.value.replace("#", ""))} /></span></label>
          <label>Picture (optional)<input className="g-input" value={String(val("image"))} placeholder="https://… a banner under the text" onChange={(e) => set("image", e.target.value)} /></label>
          <label>Need help? link (optional)<input className="g-input" value={String(val("helpUrl"))} placeholder="https://… a guide or your help channel's link" onChange={(e) => set("helpUrl", e.target.value)} /></label>
        </div>
        <div className="g-foot"><span className="g-foot-note">Use **double stars** for bold. Leave a box empty for the default.</span><button type="button" className="g-btn g-btn-light" disabled={!draft || save.isPending} onClick={() => draft && save.mutate(draft)}>{save.isPending ? "Saving…" : "Save"}</button></div>
      </Panel>
      <Panel>
        <div className="ex-form">
          <label>Post it in<ChannelSelect guild={guild.data} value={channel} onChange={setChannel} none="Pick a channel" /></label>
        </div>
        <div className="g-foot"><span className="g-foot-note">{posted ? `Posted in #${posted.name}. Posting again adds another.` : "Not posted yet. In Discord: ,binds panel #verify"}</span><button type="button" className="g-btn g-btn-light" disabled={!channel || post.isPending || Boolean(draft)} onClick={() => post.mutate()}><Plus /> {post.isPending ? "Posting…" : "Post panel"}</button></div>
      </Panel>
    </div>
  );
}
