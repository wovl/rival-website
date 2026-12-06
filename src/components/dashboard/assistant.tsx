import { PREMIUM_ON } from "@/lib/premium-switch";
/**
 * The dashboard's assistant: say what you want and rival changes the server's settings to match, or
 * does it in Discord itself (channels, roles, events, members…). Deleting, kicking and banning wait for
 * a Confirm press here; the bot holds them under a token and checks them again when it comes.
 *
 * The bot does the work (its modules/dashboard/assistant.js): it plans with its own AI keys, saves
 * each change through the same checks the dashboard's pages use, and takes credits for what it
 * changed. This page shows that as a chat: the thinking steps, the answer, and a finished card
 * listing what changed. Chats are kept in this browser only (localStorage), per server.
 */
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight, ArrowUp, Check, ChevronDown, CircleSlash, Clock, Coins, ExternalLink, History, Lock, MessageCircle, PenLine, Plus, ShieldAlert, Sparkles, Trash2, WandSparkles, X, Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { botApi } from "@/lib/bot-api";
import { rich } from "@/components/g";
import { cn } from "@/lib/utils";
import { Loading, Problem } from "./kit";

type Plan = "free" | "pro" | "yearly";
type Credits = { plan: Plan; total: number; used: number; left: number; resetsAt: string; unlimited?: boolean };
type AiModel = { id: string; name: string };
type AiCompany = { key: string; company: string; models: AiModel[] };
type About = { models?: AiCompany[]; ready: boolean; credits: Credits; cost: { change: number; design: number; chat: number }; plans: Record<Plan, number>; freeWaitMs: number; freeLocked: string[] };
type Step = { kind: "think" | "edit" | "refused" | "same" | "answer" | "confirm"; title: string; detail: string; credits: number };
type Change = { module: string; kind?: "setting" | "server"; label: string; why: string; credits: number; fields: { name: string; from: string; to: string }[]; link?: string | null };
type Refused = { module: string; label: string; reason: string };
type Confirm = { token: string; items: { title: string; detail: string; credits: number }[]; credits: number };
type Answer = { reply: string; mode: Mode; steps: Step[]; changes: Change[]; refused: Refused[]; creditsUsed: number; credits: Credits; waitMs: number; model: string; usedName?: string | null; confirm?: Confirm | null };
type Mode = "chat" | "interact";
type Turn =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; steps: Step[]; changes: Change[]; refused: Refused[]; credits: number; seconds: number; model: string; error?: boolean; confirm?: Confirm | null; confirmed?: "done" | "cancelled" };
type Chat = { id: string; title: string; at: number; turns: Turn[] };

/** Which dashboard page shows each kind of setting. */
const PAGE: Record<string, string> = { welcome: "greetings", goodbye: "greetings", boost: "greetings", pingonjoin: "greetings" };
const pageOf = (module: string) => PAGE[module] ?? module;

const IDEAS: { mode: Mode; text: string }[] = [
  { mode: "interact", text: "Make a Gaming category with a clips channel and a voice channel" },
  { mode: "interact", text: "Create a Moderators role in red that can time people out" },
  { mode: "interact", text: "Schedule a movie night event this Friday at 8pm" },
  { mode: "interact", text: "Welcome new members in my welcome channel" },
  { mode: "interact", text: "Log deleted and edited messages" },
  { mode: "interact", text: "Turn on leveling with 15 XP a message" },
  { mode: "interact", text: "Design a welcome card with the member's avatar" },
  { mode: "chat", text: "What can rival's automod block?" },
  { mode: "chat", text: "How do I stop raids?" },
];

/** What is shown while the bot is working, before its own steps arrive. */
const WAITING = ["Reading your server's settings", "Looking at your channels and roles", "Working out what to change", "Checking it against rival's rules"];

const PLAN_NAME: Record<Plan, string> = { free: "Free", pro: "Pro", yearly: "Pro yearly" };

/* ------------------------------------------------------------------ chats kept in this browser */

const KEY = (guild: string) => `bounty.assistant.${guild}`;
function loadChats(guild: string): Chat[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY(guild)) ?? "[]");
    return Array.isArray(list) ? list.filter((c) => c && typeof c.id === "string" && Array.isArray(c.turns)).slice(0, 20) : [];
  } catch { return []; }
}
function saveChats(guild: string, chats: Chat[]) {
  try { localStorage.setItem(KEY(guild), JSON.stringify(chats.slice(0, 20))); } catch { /* private mode or full: the chat still works, it just isn't kept */ }
}
const ago = (at: number) => {
  const m = Math.round((Date.now() - at) / 60_000);
  return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};

/* ------------------------------------------------------------------ pieces */

const STEP_ICON = { think: Sparkles, edit: PenLine, refused: CircleSlash, same: Check, answer: MessageCircle, confirm: ShieldAlert } as const;

/** One bar in the thinking list. Opens to show the thought behind it. */
function StepBar({ step, live = false }: { step: Step; live?: boolean }) {
  const [open, setOpen] = useState(false);
  const Icon = STEP_ICON[step.kind] ?? Sparkles;
  return (
    <div className={cn("as-step", `as-step-${step.kind}`, live && "as-step-live")}>
      <button type="button" className="as-step-head" aria-expanded={open} onClick={() => step.detail && setOpen(!open)} disabled={!step.detail}>
        <Icon className="as-step-icon" />
        <span className="as-step-title">{step.title}</span>
        {step.credits > 0 && <span className="as-credit"><Coins /> {step.credits}</span>}
        {step.detail && <ChevronDown className={cn("as-chev", open && "as-chev-open")} />}
      </button>
      {open && <p className="as-step-detail">{step.detail}</p>}
    </div>
  );
}

/** The thinking block: a header with how long it took and what it cost, and the steps under it. */
function Thinking({ steps, seconds, credits, working, startOpen }: { steps: Step[]; seconds: number; credits: number; working: boolean; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  useEffect(() => { if (working) setOpen(true); }, [working]);
  return (
    <div className={cn("as-think", working && "as-think-working")}>
      <button type="button" className="as-think-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="as-think-dot" aria-hidden />
        <span className="as-think-label">{working ? "Thinking" : `Thought for ${Math.max(1, seconds)}s`}</span>
        {working ? <span className="as-think-time">{seconds}s</span> : credits > 0 && <span className="as-credit"><Coins /> {credits} credit{credits === 1 ? "" : "s"}</span>}
        <ChevronDown className={cn("as-chev ml-auto", open && "as-chev-open")} />
      </button>
      {open && <div className="as-steps">{steps.map((s, i) => <StepBar key={`${i}-${s.title}`} step={s} live={working && i === steps.length - 1} />)}</div>}
    </div>
  );
}

/** Shown when the work is done: what changed, behind a button. */
function Finished({ guild, turn }: { guild: string; turn: Extract<Turn, { role: "assistant" }> }) {
  const [open, setOpen] = useState(false);
  const count = turn.changes.length;
  if (!turn.changes.length && !turn.refused.length) return null;
  return (
    <div className="as-done">
      <div className="as-done-head">
        <span className={cn("as-done-mark", !turn.changes.length && "as-done-mark-none")}>{turn.changes.length ? <Check /> : <CircleSlash />}</span>
        <div className="min-w-0 flex-1">
          <div className="as-done-title">{count ? `Finished: ${count} change${count === 1 ? "" : "s"}` : "Nothing was changed"}</div>
          <div className="as-done-sub">
            {turn.changes.length ? turn.changes.map((c) => c.label).join(", ") : "See why below"}
            {turn.refused.length > 0 && turn.changes.length > 0 && ` · ${turn.refused.length} not done`}
          </div>
        </div>
        <button type="button" className="as-done-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide" : "See what it did"}</button>
      </div>
      {open && (
        <div className="as-done-body">
          {turn.changes.map((c, i) => (
            <div key={`${c.module}-${i}`} className="as-change">
              <div className="as-change-head">
                <span className="as-change-name">{c.label}</span>
                {c.credits > 0 && <span className="as-credit"><Coins /> {c.credits}</span>}
                {c.kind === "server"
                  ? c.link && /^https:\/\/(discord\.com|discord\.gg)\//.test(c.link) && <a href={c.link} target="_blank" rel="noreferrer" className="as-change-link">Open in Discord <ExternalLink /></a>
                  : <Link to="/dashboard/$guildId/$tab" params={{ guildId: guild, tab: pageOf(c.module) }} className="as-change-link">Open page <ArrowRight /></Link>}
              </div>
              {c.fields.map((f, j) => (
                <div key={`${f.name}-${j}`} className="as-field">
                  <span className="as-field-name">{f.name}</span>
                  <span className="as-field-from">{f.from}</span>
                  <ArrowRight className="as-field-arrow" />
                  <span className="as-field-to">{f.to}</span>
                </div>
              ))}
            </div>
          ))}
          {turn.refused.map((r, i) => (
            <div key={`${r.module}-${i}`} className="as-change as-change-no">
              <div className="as-change-head"><span className="as-change-name">{r.label}</span><span className="as-no">Not done</span></div>
              <p className="as-no-why">{r.reason}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Deleting, kicking and banning: listed, and done only when Confirm is pressed. */
function ConfirmBox({ turn, onAnswer, busy }: { turn: Extract<Turn, { role: "assistant" }>; onAnswer: (yes: boolean) => void; busy: boolean }) {
  const c = turn.confirm;
  if (!c) return null;
  if (turn.confirmed) return <p className="as-confirm-after">{turn.confirmed === "done" ? "Confirmed." : "Cancelled. Nothing was done."}</p>;
  return (
    <div className="as-confirm" role="group" aria-label="Waiting for you to confirm">
      <div className="as-confirm-head"><ShieldAlert /> <span>{c.items.length === 1 ? "This needs your OK" : `These ${c.items.length} need your OK`}</span></div>
      {c.items.map((item, i) => (
        <div key={`${item.title}-${i}`} className="as-confirm-item">
          <b>{item.title}</b>
          {item.detail && <span>{item.detail}</span>}
        </div>
      ))}
      <div className="as-confirm-row">
        <button type="button" className="as-confirm-yes" disabled={busy} onClick={() => onAnswer(true)}>Confirm{c.credits > 0 && <> · <Coins /> {c.credits}</>}</button>
        <button type="button" className="as-confirm-no" disabled={busy} onClick={() => onAnswer(false)}>Cancel</button>
        <span className="as-confirm-note">Expires 10 minutes after it was asked.</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the model picker */

/**
 * Which AI answers (hesis, 2026-12-03: "use all of them and add a model select, clean, with logos"). The list is the
 * bot's own (GET assistant's `models`: every chat model its AI key can call, by company); "Auto" leaves it to the
 * bot, which also takes over by itself when a picked model doesn't answer. Company logos are LobeHub's open icon
 * set (MIT), copied into public/images/ai/<company key>.png; a company without one gets a plain spark.
 */
const MODEL_KEY = "bounty:assistant-model";
const LOGOS = new Set(["anthropic", "openai", "google", "xai", "deepseek", "mistral", "moonshot", "qwen", "zai", "perplexity", "cohere", "minimax", "nvidia", "xiaomi", "meta", "venice"]);
function Logo({ company }: { company: string | null }) {
  if (company && LOGOS.has(company)) return <img className="as-logo" src={`/images/ai/${company}.png`} alt="" />;
  return <span className="as-logo as-logo-auto"><Sparkles /></span>;
}
function readModel() {
  try { const v = localStorage.getItem(MODEL_KEY); return v && /^[\w.:/-]{1,80}$/.test(v) ? v : null; } catch { return null; }
}

function ModelPicker({ list, value, onPick }: { list: AiCompany[]; value: string | null; onPick: (id: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const found = useMemo(() => {
    for (const c of list) { const m = c.models.find((x) => x.id === value); if (m) return { c, m }; }
    return null;
  }, [list, value]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const words = q.trim().toLowerCase();
  const shown = list
    .map((c) => ({ ...c, models: words ? c.models.filter((m) => `${c.company} ${m.name} ${m.id}`.toLowerCase().includes(words)) : c.models }))
    .filter((c) => c.models.length);
  const pick = (id: string | null) => { onPick(id); setOpen(false); setQ(""); };
  return (
    <div className="as-model-wrap" ref={box}>
      <button type="button" className="as-model" aria-expanded={open} aria-haspopup="listbox" onClick={() => setOpen(!open)}>
        <Logo company={found?.c.key ?? null} /> <span>{found ? found.m.name : "Auto"}</span> <ChevronDown className={cn("as-chev", open && "as-chev-open")} />
      </button>
      {open && (
        <div className="as-models as-pick" role="listbox" aria-label="AI model">
          {list.length > 0 && <input className="as-pick-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search models" autoFocus aria-label="Search models" />}
          <div className="as-pick-list">
            {!words && (
              <button type="button" role="option" aria-selected={!found} className={cn("as-pick-row", !found && "as-pick-on")} onClick={() => pick(null)}>
                <Logo company={null} /><span className="as-pick-name">Auto<small>rival picks whichever model is answering best</small></span>{!found && <Check className="as-pick-tick" />}
              </button>
            )}
            {shown.map((c) => (
              <div key={c.key} className="as-pick-group">
                <p className="as-pick-head"><Logo company={c.key} />{c.company}</p>
                {c.models.map((m) => (
                  <button key={m.id} type="button" role="option" aria-selected={value === m.id} className={cn("as-pick-row as-pick-model", value === m.id && "as-pick-on")} onClick={() => pick(m.id)}>
                    <span className="as-pick-name">{m.name}</span>{value === m.id && <Check className="as-pick-tick" />}
                  </button>
                ))}
              </div>
            ))}
            {list.length === 0 && <p className="as-pick-none">rival couldn't list its models just now, so it picks one itself.</p>}
            {list.length > 0 && words && !shown.length && <p className="as-pick-none">No model matches “{q.trim()}”.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ the page */

export function AssistantPage({ id }: { id: string }) {
  const qc = useQueryClient();
  const about = useQuery({ queryKey: ["assistant", id], queryFn: () => botApi<About>(`guilds/${id}/assistant`), staleTime: 30_000, retry: 1 });
  const [chats, setChats] = useState<Chat[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("interact");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<{ steps: Step[]; started: number } | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [history, setHistory] = useState(false);
  const [model, setModel] = useState<string | null>(null);
  useEffect(() => { setModel(readModel()); }, []);
  const pickModel = (id: string | null) => { setModel(id); try { if (id) localStorage.setItem(MODEL_KEY, id); else localStorage.removeItem(MODEL_KEY); } catch { /* not kept */ } };
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => { setChats(loadChats(id)); setCurrent(null); }, [id]);
  const chat = useMemo(() => chats.find((c) => c.id === current) ?? null, [chats, current]);
  const turns = chat?.turns ?? [];
  const credits = about.data?.credits;
  const plan: Plan = credits?.plan ?? "free";

  // The seconds counter on the thinking block.
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setSeconds(Math.round((Date.now() - busy.started) / 1000)), 250);
    return () => clearInterval(t);
  }, [busy]);
  // Only the chat's own box scrolls. scrollIntoView would also scroll every box around it, and on a phone
  // that slid the whole dashboard sideways when a chat opened while the panels were still moving.
  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
  }, [turns.length, busy?.steps.length]);

  const write = useCallback((next: Chat[]) => { setChats(next); saveChats(id, next); }, [id]);

  const send = useCallback(async (said: string, as: Mode = mode) => {
    const ask = said.trim();
    if (!ask || busy) return;
    setText("");
    const chatId = chat?.id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const base: Chat = chat ?? { id: chatId, title: ask.slice(0, 60), at: Date.now(), turns: [] };
    const withAsk: Chat = { ...base, at: Date.now(), turns: [...base.turns, { role: "user", text: ask }] };
    let list = [withAsk, ...chats.filter((c) => c.id !== chatId)];
    write(list);
    setCurrent(chatId);
    const started = Date.now();
    setSeconds(0);
    setBusy({ steps: [{ kind: "think", title: WAITING[0]!, detail: "", credits: 0 }], started });
    // Placeholder steps while the bot works, one every second and a half.
    let shown = 1;
    const ticker = setInterval(() => {
      if (shown >= WAITING.length) return;
      const title = WAITING[shown++]!;
      setBusy((b) => (b ? { ...b, steps: [...b.steps, { kind: "think", title, detail: "", credits: 0 }] } : b));
    }, 1500);
    const finish = (turn: Extract<Turn, { role: "assistant" }>) => {
      list = [{ ...withAsk, turns: [...withAsk.turns, turn] }, ...list.filter((c) => c.id !== chatId)];
      write(list);
      setBusy(null);
    };
    try {
      const answer = await botApi<Answer>(`guilds/${id}/assistant`, {
        method: "POST",
        body: {
          mode: as,
          ...(model && about.data?.models?.some((c) => c.models.some((m) => m.id === model)) ? { model } : {}),
          messages: withAsk.turns.slice(-12).map((t) => ({
            role: t.role,
            content: t.role === "user" ? t.text : `${t.text}${t.changes.length ? `\n(Changed: ${t.changes.map((c) => `${c.label}: ${c.fields.map((f) => `${f.name} → ${f.to}`).join(", ")}`).join("; ")})` : ""}`,
          })),
        },
      });
      clearInterval(ticker);
      // The free assistant is slower: hold the answer until its wait has passed.
      if (answer.waitMs > 0) await new Promise((r) => setTimeout(r, Math.min(answer.waitMs, 12_000)));
      // Then the bot's own steps, one at a time, so each can be read as it lands.
      setBusy({ steps: [], started });
      for (const step of answer.steps) {
        setBusy((b) => (b ? { ...b, steps: [...b.steps, step] } : b));
        await new Promise((r) => setTimeout(r, 420));
      }
      finish({ role: "assistant", text: answer.reply, steps: answer.steps, changes: answer.changes, refused: answer.refused, credits: answer.creditsUsed, seconds: Math.round((Date.now() - started) / 1000), model: answer.usedName ?? "", confirm: answer.confirm ?? null });
      qc.setQueryData<About>(["assistant", id], (old) => (old ? { ...old, credits: answer.credits } : old));
      // The pages these settings live on should show the new values.
      if (answer.changes.length) void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "assistant" && q.queryKey.includes(id) });
    } catch (err) {
      clearInterval(ticker);
      finish({ role: "assistant", text: err instanceof Error ? err.message : "Something went wrong.", steps: [], changes: [], refused: [], credits: 0, seconds: Math.round((Date.now() - started) / 1000), model: "", error: true });
      void about.refetch();
    }
  }, [about, busy, chat, chats, id, mode, model, qc, write]);

  /** Confirm or Cancel on held-back actions. The answer is added to the same chat. */
  const answerConfirm = useCallback(async (turnIndex: number, yes: boolean) => {
    if (!chat || busy) return;
    const turn = chat.turns[turnIndex];
    if (!turn || turn.role !== "assistant" || !turn.confirm) return;
    const marked = (state: "done" | "cancelled", extra?: Extract<Turn, { role: "assistant" }>): Chat => ({
      ...chat, at: Date.now(),
      turns: [...chat.turns.map((t, i) => (i === turnIndex && t.role === "assistant" ? { ...t, confirmed: state } : t)), ...(extra ? [extra] : [])],
    });
    if (!yes) {
      write([marked("cancelled"), ...chats.filter((c) => c.id !== chat.id)]);
      void botApi(`guilds/${id}/assistant`, { method: "POST", body: { cancel: turn.confirm.token } }).catch(() => undefined);
      return;
    }
    const started = Date.now();
    setBusy({ steps: [{ kind: "confirm", title: "Doing what you confirmed", detail: "", credits: 0 }], started });
    try {
      const answer = await botApi<Answer>(`guilds/${id}/assistant`, { method: "POST", body: { confirm: turn.confirm.token } });
      write([marked("done", { role: "assistant", text: answer.reply, steps: answer.steps, changes: answer.changes, refused: answer.refused, credits: answer.creditsUsed, seconds: Math.round((Date.now() - started) / 1000), model: answer.model }), ...chats.filter((c) => c.id !== chat.id)]);
      qc.setQueryData<About>(["assistant", id], (old) => (old ? { ...old, credits: answer.credits } : old));
      if (answer.changes.length) void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "assistant" && q.queryKey.includes(id) });
    } catch (err) {
      write([marked("cancelled", { role: "assistant", text: err instanceof Error ? err.message : "Something went wrong.", steps: [], changes: [], refused: [], credits: 0, seconds: 0, model: "", error: true }), ...chats.filter((c) => c.id !== chat.id)]);
    } finally {
      setBusy(null);
    }
  }, [busy, chat, chats, id, qc, write]);

  if (about.isLoading) return <Loading label="Waking the assistant…" />;
  // A bot from before the assistant answers "Not found." for this address.
  if (about.error && /not found/i.test((about.error as Error).message)) return <Problem error={new Error("The bot is running a version from before the assistant. It works once the bot has been updated and restarted.")} onRetry={() => void about.refetch()} />;
  if (about.error) return <Problem error={about.error as Error} onRetry={() => void about.refetch()} />;
  const info = about.data!;
  // No credits since 2026-12-03 (the bot says `unlimited`): nothing to count, run out of or buy.
  const unlimited = Boolean(credits?.unlimited);
  const out = !unlimited && (credits?.left ?? 0) < info.cost.chat;
  const meter = credits ? Math.round((credits.left / credits.total) * 100) : 0;

  return (
    <div className="as-page">
      {/* ---------------- recent chats ---------------- */}
      <aside className={cn("as-side", history && "as-side-open")} aria-label="Recent chats">
        <div className="as-side-head">
          <span>Recent chats</span>
          <button type="button" className="as-icon-btn as-small-only" aria-label="Close" onClick={() => setHistory(false)}><X /></button>
        </div>
        <button type="button" className="as-new" onClick={() => { setCurrent(null); setHistory(false); }}><Plus /> New chat</button>
        <div className="as-chats">
          {chats.length === 0 && <p className="as-chats-none">Your chats with the assistant show up here. They are kept in this browser only.</p>}
          {chats.map((c) => (
            <div key={c.id} className={cn("as-chat", c.id === current && "as-chat-on")}>
              <button type="button" className="as-chat-open" onClick={() => { setCurrent(c.id); setHistory(false); }}>
                <span className="as-chat-title">{c.title}</span>
                <span className="as-chat-when">{ago(c.at)}</span>
              </button>
              <button type="button" className="as-chat-del" aria-label={`Delete “${c.title}”`} onClick={() => { write(chats.filter((x) => x.id !== c.id)); if (current === c.id) setCurrent(null); }}><Trash2 /></button>
            </div>
          ))}
        </div>
        {!unlimited && <div className="as-plan">
          <div className="as-plan-row"><span className="as-plan-name">{PLAN_NAME[plan]}</span><span className="as-plan-count">{credits?.left ?? 0} / {credits?.total ?? 0}</span></div>
          <div className="as-meter" role="img" aria-label={`${credits?.left ?? 0} of ${credits?.total ?? 0} credits left`}><i style={{ width: `${meter}%` }} /></div>
          <p className="as-plan-note">A change (a setting, or a channel, role or event made) is {info.cost.change} credits, a designed card {info.cost.design}, an answer {info.cost.chat}. Credits refill on the 1st.</p>
          {plan === "free" && <Link to="/premium" className="as-upgrade"><Zap /> Get Pro: {info.plans.pro} credits, no wait</Link>}
        </div>}
      </aside>
      {history && <button type="button" className="as-scrim" aria-label="Close recent chats" onClick={() => setHistory(false)} />}

      {/* ---------------- the chat ---------------- */}
      <section className="as-main">
        <header className="as-top">
          <button type="button" className="as-icon-btn as-small-only" aria-label="Recent chats" onClick={() => setHistory(true)}><History /></button>
          <div className="as-modes" role="tablist" aria-label="Mode">
            <button type="button" role="tab" aria-selected={mode === "interact"} className={cn("as-mode", mode === "interact" && "as-mode-on")} onClick={() => setMode("interact")}><WandSparkles /> Interact</button>
            <button type="button" role="tab" aria-selected={mode === "chat"} className={cn("as-mode", mode === "chat" && "as-mode-on")} onClick={() => setMode("chat")}><MessageCircle /> Chat</button>
          </div>
          <ModelPicker list={about.data?.models ?? []} value={model} onPick={pickModel} />
          {!unlimited && <span className="as-credits" title="Assistant credits left this month"><Coins /> {credits?.left ?? 0}</span>}
        </header>

        <div ref={scroller} className="as-scroll">
          {turns.length === 0 && !busy && (
            <div className="as-empty g-rise">
              <span className="as-orb" aria-hidden><Sparkles /></span>
              <h1 className="as-empty-title">What should rival do?</h1>
              <p className="as-empty-lead">{mode === "interact" ? "Say it in your own words. rival changes its settings, makes channels, roles and events, and handles members, then shows you exactly what it did. Deleting, kicking and banning wait for your OK." : "Ask anything about rival. Nothing in your server is changed in Chat."}</p>
              {!info.ready && <p className="as-warn">The assistant is switched off on the bot right now: it has no AI key.</p>}
              <div className="as-ideas">
                {IDEAS.filter((i) => i.mode === mode).map((i) => <button key={i.text} type="button" className="as-idea" onClick={() => void send(i.text, i.mode)} disabled={out || !info.ready}>{i.text}</button>)}
              </div>
            </div>
          )}
          {turns.map((t, i) => t.role === "user" ? (
            <div key={i} className="as-you"><p>{t.text}</p></div>
          ) : (
            <div key={i} className="as-bot">
              {t.steps.length > 0 && <Thinking steps={t.steps} seconds={t.seconds} credits={t.credits} working={false} startOpen={false} />}
              <div className={cn("as-reply", t.error && "as-reply-error")}>{rich(t.text)}</div>
              {!t.error && t.model && !t.model.startsWith("rival Assistant") && <p className="as-by">Answered by {t.model}</p>}
              <Finished guild={id} turn={t} />
              <ConfirmBox turn={t} busy={Boolean(busy)} onAnswer={(yes) => void answerConfirm(i, yes)} />
            </div>
          ))}
          {busy && <div className="as-bot"><Thinking steps={busy.steps} seconds={seconds} credits={0} working startOpen /></div>}
        </div>

        <form className="as-composer" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
          <div className="g-composer">
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={2000} disabled={out || !info.ready}
              placeholder={out ? "You're out of credits for this month" : mode === "interact" ? "Tell rival what to set up or change…" : "Ask rival a question…"}
              aria-label="Message the assistant"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text); } }} />
            <div className="mt-2 flex items-center gap-3">
              <span className="as-hint">{unlimited ? (mode === "interact" ? "Changes this server" : "Changes nothing") : mode === "interact" ? `Changes this server · ${info.cost.change} credits a change` : `Changes nothing · ${info.cost.chat} credit an answer`}</span>
              <button type="submit" className="g-send ml-auto" aria-label="Send" disabled={!text.trim() || Boolean(busy) || out || !info.ready}><ArrowUp className="size-[18px]" /></button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
