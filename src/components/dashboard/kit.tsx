/**
 * Pieces every dashboard page shares: the server's channels and roles (from the bot), the page header,
 * loading and error states, pickers, and the in-card save footer greed uses.
 */
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { Hash, Info, Loader2, Plus, RefreshCw, Volume2, X } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { botApi } from "@/lib/bot-api";
import { Empty, Panel } from "@/components/g";
import { cn } from "@/lib/utils";
import { findTab } from "./nav";

export type BotChannel = { id: string; name: string; type: "text" | "voice" | "category"; parentId: string | null };
export type BotRole = { id: string; name: string; color: string | null; managed: boolean };
export type BotGuild = {
  id: string; name: string; icon: string | null; members: number;
  premium: { active: boolean; via?: string; expiresAt?: string | null };
  limits: Record<string, number>;
  channels: BotChannel[]; roles: BotRole[];
  antinukeRules: string[]; logCategories: string[]; modules: string[];
};

/** Channels, roles, premium and limits, straight from the bot (so it matches what the bot can see). */
export function useBotGuild(id: string) {
  return useQuery({ queryKey: ["bot-guild", id], queryFn: () => botApi<BotGuild>(`guilds/${id}`), staleTime: 60_000, retry: 1 });
}

/**
 * The top of a settings page: one card holding the page's own icon (the one beside it in the menu), its
 * name large and its one-line description in grey (hesis, 02:42 on 2026-11-23, from guns.lol's dashboard).
 * The icon is looked up from the address, so no page has to pass it.
 */
export function PageHead({ title, desc, aside }: { title: ReactNode; desc?: ReactNode; aside?: ReactNode }) {
  const tab = useRouterState({ select: (s) => s.location.pathname.match(/^\/dashboard\/[^/]+\/([^/]+)/)?.[1] });
  const Icon = tab ? findTab(tab)?.icon : undefined;
  return (
    <>
      <header className="g-dash-head g-rise flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="g-dash-head-main min-w-0">
          {Icon && <span className="g-dash-ico" aria-hidden><Icon /></span>}
          <div className="min-w-0">
            <h1 className="g-h1">{title}</h1>
            {desc && <p className="g-lead mt-3 max-w-2xl">{desc}</p>}
          </div>
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </header>
      <hr className="g-rule mb-7" />
    </>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return <div role="status" className="flex items-center gap-3 py-16 text-[15px] font-light text-[#8d8d93]"><Loader2 className="size-4 animate-spin" /> {label}</div>;
}

/** The bot API said no (or is offline). Says so plainly, with a retry. */
export function Problem({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  const offline = /offline|not configured|BOT_API|502|503/i.test(error.message);
  return (
    <Panel>
      <Empty icon={Info} title={offline ? "rival's settings link is offline" : "This didn't load"} text={offline ? "The website can't reach the bot right now, so nothing is shown rather than made-up settings. Try again in a moment." : error.message}>
        {onRetry && <button type="button" className="g-btn g-btn-dark" onClick={onRetry}><RefreshCw /> Try again</button>}
      </Empty>
    </Panel>
  );
}

export function ChannelSelect({ guild, value, onChange, kind = "text", none = "None", id }: { guild?: BotGuild | undefined; value: string | null; onChange: (v: string | null) => void; kind?: BotChannel["type"]; none?: string | undefined; id?: string }) {
  const options = (guild?.channels ?? []).filter((c) => c.type === kind);
  const missing = value && !options.some((c) => c.id === value);
  return (
    <select id={id} className="g-select" data-kind={kind === "voice" ? "voice" : kind === "category" ? "folder" : "channel"} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{none}</option>
      {missing && <option value={value!}>Unknown channel</option>}
      {/* The field draws the kind (a hash, a speaker, a folder) at its start, so the names go in bare. */}
      {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
}

export function RoleSelect({ guild, value, onChange, none = "None", id }: { guild?: BotGuild | undefined; value: string | null; onChange: (v: string | null) => void; none?: string | undefined; id?: string }) {
  const options = (guild?.roles ?? []).filter((r) => !r.managed);
  const missing = value && !options.some((r) => r.id === value);
  return (
    <select id={id} className="g-select" data-kind="role" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{none}</option>
      {missing && <option value={value!}>Unknown role</option>}
      {options.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
    </select>
  );
}

/** Several roles or channels: chips plus an "add" menu. */
/** `textOnly` leaves voice channels out, for settings where rival posts a message. */
export function IdPicker({ guild, value, onChange, kind, textOnly = false }: { guild?: BotGuild | undefined; value: string[]; onChange: (v: string[]) => void; kind: "roles" | "channels"; textOnly?: boolean }) {
  const list = kind === "roles"
    ? (guild?.roles ?? []).filter((r) => !r.managed).map((r) => ({ id: r.id, name: `@${r.name}` }))
    : (guild?.channels ?? []).filter((c) => (textOnly ? c.type === "text" : c.type !== "category")).map((c) => ({ id: c.id, name: c.type === "voice" ? `🔊 ${c.name}` : `# ${c.name}` }));
  const name = (id: string) => list.find((x) => x.id === id)?.name ?? (kind === "roles" ? "Unknown role" : "Unknown channel");
  const left = list.filter((x) => !value.includes(x.id));
  return (
    <div className="space-y-2.5">
      {value.length > 0 && (
        <div className="g-chips">
          {value.map((id) => (
            <span key={id} className="g-chip">{name(id)}<button type="button" aria-label={`Remove ${name(id)}`} onClick={() => onChange(value.filter((v) => v !== id))}><X className="size-3.5" /></button></span>
          ))}
        </div>
      )}
      <select className="g-select" data-kind="add" value="" onChange={(e) => e.target.value && onChange([...value, e.target.value])} aria-label={kind === "roles" ? "Add a role" : "Add a channel"}>
        <option value="">{kind === "roles" ? "Add a role…" : "Add a channel…"}</option>
        {left.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
    </div>
  );
}

/** A free-text list (blocked words, allowed sites): type and press Enter. */
export function WordsInput({ value, onChange, placeholder, max }: { value: string[]; onChange: (v: string[]) => void; placeholder: string; max?: number | undefined }) {
  const [text, setText] = useState("");
  const add = () => {
    const words = text.split(",").map((w) => w.trim().toLowerCase()).filter(Boolean).filter((w) => !value.includes(w));
    if (words.length) onChange([...value, ...words].slice(0, max ?? 500));
    setText("");
  };
  return (
    <div className="space-y-2.5">
      {value.length > 0 && (
        <div className="g-chips">
          {value.map((w) => <span key={w} className="g-chip">{w}<button type="button" aria-label={`Remove ${w}`} onClick={() => onChange(value.filter((x) => x !== w))}><X className="size-3.5" /></button></span>)}
        </div>
      )}
      <div className="flex gap-2">
        <input className="g-input" value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <button type="button" className="g-btn g-btn-dark !h-[42px] !w-[46px] !px-0" aria-label="Add" onClick={add}><Plus /></button>
      </div>
      {max && <p className="text-[13px] font-light text-[#67676b]">{value.length} of {max}</p>}
    </div>
  );
}

export function NumberField({ value, onChange, unit, min, max, id }: { value: number | null; onChange: (v: number | null) => void; unit?: string | undefined; min?: number; max?: number; id?: string }) {
  return (
    <div className="g-num">
      <input id={id} className="g-input" inputMode="numeric" value={value ?? ""} min={min} max={max}
        onChange={(e) => { const v = e.target.value.replace(/[^\d]/g, ""); onChange(v === "" ? null : Number(v)); }} />
      {unit && <span>{unit}</span>}
    </div>
  );
}

/**
 * A number chosen by dragging: a track with five marks along it and what each stands for under it, and the
 * exact figure in a box beside it for typing (hesis, 02:42 on 2026-11-23, from guns.lol's dashboard).
 * For ranges short enough that a drag can land on any value; longer ones keep the plain number box.
 */
export function SlideField({ value, onChange, unit, min, max, id }: { value: number | null; onChange: (v: number | null) => void; unit?: string | undefined; min: number; max: number; id?: string }) {
  const at = Math.min(max, Math.max(min, value ?? min));
  const marks = [0, 0.25, 0.5, 0.75, 1].map((part) => Math.round(min + (max - min) * part));
  return (
    <div className="g-slide">
      <div className="g-slide-track">
        <input type="range" aria-label="Drag to set" min={min} max={max} step={1} value={at} style={{ "--p": `${((at - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
        <div className="g-slide-marks" aria-hidden>{marks.map((mark, i) => <span key={i} data-on={at >= mark || undefined}><i />{mark}</span>)}</div>
      </div>
      <NumberField {...(id ? { id } : {})} value={value} unit={unit} min={min} max={max} onChange={(v) => onChange(v === null ? null : Math.min(max, v))} />
    </div>
  );
}

/** "Up to date" / "Unsaved changes", Discard and Save, at the bottom of a settings card. */
export function SaveFoot({ dirty, saving, onDiscard, onSave, note }: { dirty: boolean; saving: boolean; onDiscard: () => void; onSave: () => void; note?: string }) {
  return (
    <div className="g-foot">
      <span className="g-foot-note">{saving ? "Saving…" : note ?? (dirty ? "Unsaved changes" : "Up to date")}</span>
      <button type="button" className="g-btn g-btn-dark" disabled={!dirty || saving} onClick={onDiscard}>Discard</button>
      <button type="button" className="g-btn g-btn-light" disabled={!dirty || saving} onClick={onSave}>{saving ? <Loader2 className="animate-spin" /> : null}Save changes</button>
    </div>
  );
}

export const channelName = (guild: BotGuild | undefined, id: string | null | undefined) => {
  const c = guild?.channels.find((x) => x.id === id);
  return c ? c.name : id ? "unknown channel" : "none";
};
export const roleName = (guild: BotGuild | undefined, id: string | null | undefined) => guild?.roles.find((x) => x.id === id)?.name ?? (id ? "unknown role" : "none");

export function ChannelTag({ guild, id }: { guild?: BotGuild | undefined; id: string | null | undefined }) {
  const c = guild?.channels.find((x) => x.id === id);
  const Icon = c?.type === "voice" ? Volume2 : Hash;
  return <span className={cn("inline-flex items-center gap-1 text-[#c9c9cf]")}><Icon className="size-3.5 text-[#8d8d93]" />{c?.name ?? "unknown channel"}</span>;
}
