/**
 * Giveaways → Message and Giveaways → Winner form (hesis, 2026-11-26: "Add this", with screenshots of another
 * bot's giveaway message customizer, its winner form and an ended giveaway with a "fill in winner form" button).
 * Only the idea was taken: the fields, words and look are rival's.
 *
 * Both are kept for the whole server by the bot (GET/PUT guilds/:id/giveaway-design, its
 * modules/dashboard/collections.js and modules/giveaways/design.js), which checks everything; this page only
 * mirrors its limits. A giveaway copies them when it starts, so saving here never changes one already running.
 * The preview draws the card the way the bot builds it (designedCard): heading and description, the thumbnail
 * beside them, the picture, then the result and the footer under a line, and the entry buttons.
 */
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ArrowUpRight, ChevronDown, ClipboardList, Plus, Trash2, X } from "lucide-react";
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";
import { botApi } from "@/lib/bot-api";
import { sessionQuery } from "@/lib/queries";
import { Empty, Panel, Row, SectionLabel, Seg, Toggle } from "@/components/g";
import { ChannelSelect, Loading, Problem, SaveFoot, useBotGuild } from "./kit";
import { Text, type Names } from "./channel-chat";

/* ------------------------------------------------------------------ what the bot keeps */

type Design = { title: string | null; description: string | null; colour: number | null; image: string | null; thumbnail: string | null; footer: string | null };
type QType = "short" | "long" | "select" | "radio" | "checkbox";
type Question = { id: string; label: string; type: QType; description: string | null; placeholder: string | null; required: boolean; options: string[] };
type Form = { title: string; questions: Question[]; sendTo: string };
type DesignData = {
  design: Design | null; form: Form | null;
  entry?: { mode: "button" | "reaction" | "both"; emoji: string; winText: string | null };
  vars: { name: string; what: string }[];
  types: { id: QType; label: string }[];
  limits: { design?: Record<string, number>; form?: Record<string, number> };
};
type Claim = { id: number; giveawayId: number; prize: string; at: string; user: { name: string; avatar: string | null }; winner: boolean; answers: { label: string; answer: string }[] };

function useDesign(id: string) {
  const queryClient = useQueryClient();
  const key = ["giveaway-design", id];
  const request = useQuery({ queryKey: key, queryFn: () => botApi<DesignData>(`guilds/${id}/giveaway-design`), retry: false });
  const save = useMutation({
    mutationFn: (body: { design: Design | null; form: Form | null }) => botApi<DesignData>(`guilds/${id}/giveaway-design`, { method: "PUT", body }),
    onSuccess: (data) => { queryClient.setQueryData(key, data); toast.success("Saved. Giveaways started from now on use it."); },
    onError: (error: Error) => toast.error(error.message),
  });
  return { request, save };
}

/** The bot sends the message's limits and the form's apart (both have a title and a description). */
const limit = (data: DesignData | undefined, part: "design" | "form", name: string, fallback: number) => data?.limits?.[part]?.[name] ?? fallback;
const HTTPS = /^https:\/\/[^\s<>"']{4,1000}$/i;
const HEX = /^#?[0-9a-f]{6}$/i;
const hexOf = (n: number | null | undefined) => (typeof n === "number" ? `#${n.toString(16).padStart(6, "0")}` : "");

/* ------------------------------------------------------------------ sample values for the preview */

const HOST_ID = "100000000000000001";
const WINNER_ID = "100000000000000002";

function useSample(id: string, data: DesignData | undefined) {
  const session = useQuery(sessionQuery);
  const guild = useBotGuild(id);
  const user = session.data?.user;
  return useMemo(() => {
    const ends = Math.floor(Date.now() / 1000) + 2 * 86400 + 3 * 3600;
    const names: Names = { users: { [HOST_ID]: user?.global_name || user?.username || "you", [WINNER_ID]: "winner" }, roles: {}, channels: {} };
    const vars: Record<string, string> = {
      prize: "Nitro Classic", winners: "1", host: `<@${HOST_ID}>`, entries: "42",
      ends: `<t:${ends}:R>`, "ends.date": `<t:${ends}:f>`, emoji: data?.entry?.emoji || "🎉",
      server: guild.data?.name ?? "your server", requirements: "Anyone can enter",
    };
    const fill = (text: string) => text.replace(/\{(prize|winners|host|entries|ends\.date|ends|emoji|server|requirements)\}/g, (_, k: string) => vars[k] ?? "");
    return { names, vars, fill };
  }, [user?.global_name, user?.username, data?.entry?.emoji, guild.data?.name]);
}

const BotIcon = ({ name }: { name: string }) => <img src={`/images/icons/bot/${name}.png`} alt="" className="cv-emoji gd-ico" draggable={false} />;

/** Discord's message area, without the bot's picture and name: only what it posts. */
function Discord({ children, label }: { children: ReactNode; label: string }) {
  return <div className="gd-discord" role="img" aria-label={label}>{children}</div>;
}

/* ================================================================== the message */

type DesignDraft = { title: string; description: string; colour: string; image: string; thumbnail: string; footer: string };
const BLANK: DesignDraft = { title: "", description: "", colour: "", image: "", thumbnail: "", footer: "" };
const toDraft = (d: Design | null): DesignDraft => (d ? { title: d.title ?? "", description: d.description ?? "", colour: hexOf(d.colour), image: d.image ?? "", thumbnail: d.thumbnail ?? "", footer: d.footer ?? "" } : BLANK);
/** A starting point: what rival's own card says, as variables. */
const STARTER: DesignDraft = {
  title: "{emoji} {prize}",
  description: "Hosted by {host}\nWinners: **{winners}**\nEnds {ends} ({ends.date})\n\n**Requirements**\n{requirements}",
  colour: "#c99bb0", image: "", thumbnail: "", footer: "{server} giveaways",
};

function draftToDesign(x: DesignDraft): Design | null {
  const clean = (v: string) => (v.trim() ? v.replace(/\r/g, "").trim() : null);
  const d: Design = { title: clean(x.title), description: clean(x.description), colour: HEX.test(x.colour.trim()) ? parseInt(x.colour.trim().replace("#", ""), 16) : null, image: clean(x.image), thumbnail: clean(x.thumbnail), footer: clean(x.footer) };
  return d.title || d.description ? d : null;
}

/** Equal as data, whatever order the keys came in (the bot's JSON and the page's drafts list them differently). */
const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

export function GiveawayMessage({ id }: { id: string }) {
  const { request, save } = useDesign(id);
  const data = request.data;
  const saved = useMemo(() => toDraft(data?.design ?? null), [data?.design]);
  const [draft, setDraft] = useState<DesignDraft | null>(null);
  const [ended, setEnded] = useState(false);
  const x = draft ?? saved;
  const set = (patch: Partial<DesignDraft>) => setDraft({ ...x, ...patch });
  const sample = useSample(id, data);

  // The variable buttons type into whichever text box was used last.
  const boxes = useRef<Record<"title" | "description" | "footer", HTMLInputElement | HTMLTextAreaElement | null>>({ title: null, description: null, footer: null });
  const lastBox = useRef<"title" | "description" | "footer">("description");
  const insert = (token: string) => {
    const which = lastBox.current;
    const el = boxes.current[which];
    const value = x[which];
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    set({ [which]: value.slice(0, start) + token + value.slice(end) } as Partial<DesignDraft>);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + token.length, start + token.length); });
  };

  if (request.isPending) return <Loading />;
  if (request.error) return <Problem error={request.error} onRetry={() => void request.refetch()} />;

  const problems: string[] = [];
  if (x.image.trim() && !HTTPS.test(x.image.trim())) problems.push("The picture must be an https:// link.");
  if (x.thumbnail.trim() && !HTTPS.test(x.thumbnail.trim())) problems.push("The thumbnail must be an https:// link.");
  if (x.colour.trim() && !HEX.test(x.colour.trim())) problems.push("The colour must look like #c99bb0.");
  const design = draftToDesign(x);
  const dirty = !same(draftToDesign(x), draftToDesign(saved));
  const max = { title: limit(data, "design", "title", 256), description: limit(data, "design", "description", 3500), footer: limit(data, "design", "footer", 200) };
  const on = Boolean(data?.design);

  const focusAs = (name: "title" | "description" | "footer") => ({
    ref: (el: HTMLInputElement | HTMLTextAreaElement | null) => { boxes.current[name] = el; },
    onFocus: () => { lastBox.current = name; },
  });

  return (
    <div className="gd">
      <div className="gd-edit">
        <p className="g-text mb-5">The card rival posts when someone runs <code className="g-code">/giveaway start</code>. Giveaways started after you save use it; the ones running now keep theirs. A giveaway on someone&rsquo;s own message keeps that message.</p>
        {!on && !draft && (
          <Panel className="mb-5">
            <Row title="Using rival's own card" desc="Write a title or a description to use your own instead.">
              <button type="button" className="g-btn g-btn-dark g-btn-sm" onClick={() => setDraft(STARTER)}>Start from an example</button>
            </Row>
          </Panel>
        )}
        <SectionLabel>Text</SectionLabel>
        <Panel>
          <Row stack title="Title" desc="A heading at the top of the card.">
            <Counted value={x.title} max={max.title}><input className="g-input" maxLength={max.title} value={x.title} onChange={(e) => set({ title: e.target.value })} placeholder="{emoji} {prize}" {...focusAs("title")} /></Counted>
          </Row>
          <Row stack title="Description" desc="Discord's markdown works here: **bold**, *italic*, > quotes, -# small print.">
            <Counted value={x.description} max={max.description}><textarea className="g-area gd-area" maxLength={max.description} value={x.description} onChange={(e) => set({ description: e.target.value })} placeholder={"Hosted by {host}\nEnds {ends}"} {...focusAs("description")} /></Counted>
          </Row>
          <Row stack title="Variables" desc="Tap one to put it where you were typing. Each becomes the giveaway's own value.">
            <div className="gd-vars">
              {(data?.vars ?? []).map((v) => <button key={v.name} type="button" className="gd-var" title={v.what} onClick={() => insert(v.name)}>{v.name}</button>)}
            </div>
            <details className="gd-vars-what">
              <summary>What each one becomes</summary>
              <dl>{(data?.vars ?? []).map((v) => <div key={v.name}><dt>{v.name}</dt><dd>{v.what}</dd></div>)}</dl>
            </details>
          </Row>
          <Row stack title="Footer" desc="Small grey print at the bottom.">
            <Counted value={x.footer} max={max.footer}><input className="g-input" maxLength={max.footer} value={x.footer} onChange={(e) => set({ footer: e.target.value })} placeholder="Good luck from {server}" {...focusAs("footer")} /></Counted>
          </Row>
        </Panel>
        <SectionLabel>Look</SectionLabel>
        <Panel>
          <Row stack title="Colour" desc="The stripe down the side. Empty for none.">
            <div className="gd-colour">
              <label className="gd-swatch" style={{ "--sw": HEX.test(x.colour.trim()) ? `#${x.colour.trim().replace("#", "")}` : "transparent" } as CSSProperties} data-none={!HEX.test(x.colour.trim()) || undefined}>
                <input type="color" aria-label="Pick a colour" value={HEX.test(x.colour.trim()) ? `#${x.colour.trim().replace("#", "")}` : "#c99bb0"} onChange={(e) => set({ colour: e.target.value })} />
              </label>
              <input className="g-input gd-hex" maxLength={7} value={x.colour} onChange={(e) => set({ colour: e.target.value })} placeholder="#c99bb0" aria-label="Colour as hex" />
              {x.colour && <button type="button" className="g-icon-btn" aria-label="No colour" title="No colour" onClick={() => set({ colour: "" })}><X /></button>}
            </div>
          </Row>
          <Row stack title="Picture" desc="A big picture under the text. An https:// link to an image.">
            <input className="g-input" inputMode="url" value={x.image} onChange={(e) => set({ image: e.target.value })} placeholder="https://…" />
          </Row>
          <Row stack title="Thumbnail" desc="A small picture beside the title.">
            <input className="g-input" inputMode="url" value={x.thumbnail} onChange={(e) => set({ thumbnail: e.target.value })} placeholder="https://…" />
          </Row>
        </Panel>
        {problems.length > 0 && <div className="gd-problems">{problems.map((p) => <p key={p}>{p}</p>)}</div>}
        <Panel className="mt-5">
          <SaveFoot
            dirty={dirty}
            saving={save.isPending}
            {...(!design && on ? { note: "Empty: giveaways go back to rival's card" } : {})}
            onDiscard={() => setDraft(null)}
            onSave={() => {
              if (problems.length) { toast.error(problems[0]!); return; }
              save.mutate({ design, form: data?.form ?? null }, { onSuccess: () => setDraft(null) });
            }}
          />
          {on && (
            <div className="gd-off">
              <button type="button" className="g-btn g-btn-dark g-btn-sm" disabled={save.isPending} onClick={() => save.mutate({ design: null, form: data?.form ?? null }, { onSuccess: () => setDraft(null) })}>Go back to rival&rsquo;s card</button>
            </div>
          )}
        </Panel>
      </div>

      <div className="gd-side">
        <div className="gd-side-head">
          <SectionLabel>Preview</SectionLabel>
          <Seg label="Show the giveaway" value={ended ? "ended" : "running"} onChange={(v) => setEnded(v === "ended")} items={[{ id: "running", label: "Running" }, { id: "ended", label: "Ended" }]} />
        </div>
        {design ? (
          <Discord label="How the giveaway card will look in Discord">
            <DesignedCard x={x} ended={ended} sample={sample} mode={data?.entry?.mode ?? "button"} />
          </Discord>
        ) : (
          <div className="gd-empty">
            <Empty icon={ClipboardList} title="rival's own card" text="With no title or description, giveaways use rival's standard card. Write either one to see yours here." />
          </div>
        )}
        <p className="gd-note">Sample values: the prize is &ldquo;Nitro Classic&rdquo;, you are the host and it ends in two days. Requirements come from <code className="g-code">/giveaway config</code>.</p>
      </div>
    </div>
  );
}

function Counted({ value, max, children }: { value: string; max: number; children: ReactNode }) {
  const left = max - value.length;
  return <div className="gd-counted">{children}{left <= Math.min(200, max / 4) && <span className="gd-count" data-low={left < 20 || undefined}>{left}</span>}</div>;
}

function DesignedCard({ x, ended, sample, mode }: { x: DesignDraft; ended: boolean; sample: ReturnType<typeof useSample>; mode: "button" | "reaction" | "both" }) {
  const { fill, names, vars } = sample;
  const head = [x.title.trim() ? `## ${fill(x.title.trim())}` : null, x.description.trim() ? fill(x.description.trim()) : null].filter(Boolean).join("\n");
  const colour = HEX.test(x.colour.trim()) ? `#${x.colour.trim().replace("#", "")}` : null;
  const thumb = HTTPS.test(x.thumbnail.trim()) ? x.thumbnail.trim() : null;
  const image = HTTPS.test(x.image.trim()) ? x.image.trim() : null;
  const footer = x.footer.trim() ? `-# ${fill(x.footer.trim())}` : null;
  const enter = ended ? null : mode === "reaction" ? `-# React with ${vars["emoji"]} to enter` : mode === "both" ? `-# Press **Enter** or react with ${vars["emoji"]}` : null;
  return (
    <div className="cv-card gd-card" style={colour ? ({ "--bar": colour } as CSSProperties) : undefined} data-bar={colour ? "" : undefined}>
      {thumb ? (
        <div className="cv-section">
          <div className="min-w-0 flex-1"><Text text={head} names={names} /></div>
          <div className="cv-section-side"><img src={thumb} alt="" className="cv-thumb" referrerPolicy="no-referrer" /></div>
        </div>
      ) : <Text text={head} names={names} />}
      {image && <div className="cv-gallery" data-n={1}><img src={image} alt="" referrerPolicy="no-referrer" /></div>}
      {(ended || footer) && (
        <>
          <div className="cv-rule" data-line />
          <div>
            {ended && <div className="gd-result"><BotIcon name="trophy" /><Text text={`**Winners:** <@${WINNER_ID}>`} names={names} /></div>}
            {footer && <Text text={footer} names={names} />}
          </div>
        </>
      )}
      {enter && <Text text={enter} names={names} />}
      <div className="cv-row">
        {mode !== "reaction" && <span className="cv-btn" data-kind="secondary" data-off={ended || undefined}><BotIcon name="gift" /><span>Enter ({vars["entries"]})</span></span>}
        <span className="cv-btn" data-kind="secondary"><span>{mode === "reaction" ? `View entries (${vars["entries"]})` : "View entries"}</span></span>
      </div>
    </div>
  );
}

/* ================================================================== the winner form */

type QDraft = { key: string; label: string; type: QType; description: string; placeholder: string; required: boolean; options: string[] };
type FormDraft = { title: string; sendTo: string; questions: QDraft[] };
let keys = 0;
const newKey = () => `k${++keys}`;
const toForm = (f: Form | null): FormDraft => ({
  title: f?.title ?? "",
  sendTo: f?.sendTo ?? "host",
  questions: (f?.questions ?? []).map((q) => ({ key: newKey(), label: q.label, type: q.type, description: q.description ?? "", placeholder: q.placeholder ?? "", required: q.required, options: q.options })),
});
const blankQuestion = (): QDraft => ({ key: newKey(), label: "", type: "short", description: "", placeholder: "", required: true, options: [] });
/** What the bot would keep: the same shape it sends back, so "unsaved changes" only lights up for real ones. */
function draftToForm(x: FormDraft): Form | null {
  const t = (v: string) => (v.trim() ? v.trim() : null);
  const questions = x.questions.filter((q) => q.label.trim()).map((q, i) => ({
    id: `q${i + 1}`, label: q.label.trim(), type: q.type, description: t(q.description),
    // Kept for every type, as the bot keeps it (only text boxes and menus show it).
    placeholder: t(q.placeholder),
    required: q.type === "checkbox" ? false : q.required,
    options: q.type === "select" || q.type === "radio" ? [...new Set(q.options.map((o) => o.trim()).filter(Boolean))] : [],
  }));
  if (!questions.length) return null;
  return { title: x.title.trim() || "Claim your prize", questions, sendTo: x.sendTo };
}
const compare = (f: Form | null) => (f ? { ...f, questions: f.questions.map(({ id: _id, ...q }) => q) } : null);
const TYPE_HELP: Record<QType, string> = {
  short: "One line of text.",
  long: "A bigger box for a few lines.",
  select: "Pick one from a menu.",
  radio: "Pick one of 2 to 10 choices, all shown.",
  checkbox: "One box to tick, like \"I read the rules\".",
};

export function GiveawayWinnerForm({ id }: { id: string }) {
  const { request, save } = useDesign(id);
  const guild = useBotGuild(id);
  const claims = useQuery({ queryKey: ["giveaway-claims", id], queryFn: () => botApi<{ items: Claim[] }>(`guilds/${id}/giveaway-claims`), retry: false, refetchInterval: 60_000 });
  const data = request.data;
  const saved = useMemo(() => toForm(data?.form ?? null), [data?.form]);
  const [draft, setDraft] = useState<FormDraft | null>(null);
  const x = draft ?? saved;
  const set = (patch: Partial<FormDraft>) => setDraft({ ...x, ...patch });
  const setQ = (key: string, patch: Partial<QDraft>) => set({ questions: x.questions.map((q) => (q.key === key ? { ...q, ...patch } : q)) });
  const move = (i: number, by: number) => {
    const list = [...x.questions];
    const [q] = list.splice(i, 1);
    list.splice(i + by, 0, q!);
    set({ questions: list });
  };
  const sample = useSample(id, data);

  if (request.isPending) return <Loading />;
  if (request.error) return <Problem error={request.error} onRetry={() => void request.refetch()} />;

  const lim = (name: string, fallback: number) => limit(data, "form", name, fallback);
  const form = draftToForm(x);
  const dirty = !same(compare(form), compare(data?.form ?? null));
  const on = Boolean(data?.form);
  const problems: string[] = [];
  x.questions.forEach((q, i) => {
    const n = q.options.map((o) => o.trim()).filter(Boolean).length;
    if (q.label.trim() && q.type === "radio" && n < 2) problems.push(`Question ${i + 1} needs at least two choices.`);
    if (q.label.trim() && q.type === "select" && n < 1) problems.push(`Question ${i + 1} needs at least one option in its menu.`);
  });
  if (x.sendTo !== "host" && !/^\d{17,20}$/.test(x.sendTo)) problems.push("Pick the channel the answers go to.");
  const types = data?.types?.length ? data.types : (Object.keys(TYPE_HELP) as QType[]).map((t) => ({ id: t, label: t }));

  return (
    <div className="gd">
      <div className="gd-edit">
        <p className="g-text mb-5">When a giveaway ends, its result gets a <strong>Fill in winner form</strong> button. Only the winners can open it, and what they answer goes to the host (or a channel you pick), so you can hand over the prize without chasing anyone. Giveaways started after you save get it.</p>
        <SectionLabel>Form</SectionLabel>
        <Panel>
          <Row stack title="Form title" desc="The heading of the form in Discord.">
            <Counted value={x.title} max={lim("title", 45)}><input className="g-input" maxLength={lim("title", 45)} value={x.title} onChange={(e) => set({ title: e.target.value })} placeholder="Claim your prize" /></Counted>
          </Row>
          <Row stack title="Answers go to" desc={x.sendTo === "host" ? "The host gets a DM with each winner's answers." : "Posted in this channel, for whoever can see it."}>
            <Seg fill label="Where answers go" value={x.sendTo === "host" ? "host" : "channel"} onChange={(v) => set({ sendTo: v === "host" ? "host" : "" })} items={[{ id: "host", label: "Host's DMs" }, { id: "channel", label: "A channel" }]} />
          </Row>
          {x.sendTo !== "host" && (
            <Row stack title="Channel"><ChannelSelect guild={guild.data} value={x.sendTo || null} none="Pick a channel" onChange={(v) => set({ sendTo: v ?? "" })} /></Row>
          )}
        </Panel>

        <div className="gd-q-head">
          <SectionLabel>Questions</SectionLabel>
          <span className="g-count">{x.questions.length}/{lim("questions", 5)}</span>
        </div>
        {x.questions.length === 0 && (
          <Panel><Empty icon={ClipboardList} title="No questions yet" text="Add up to five. Discord fits five in one form." /></Panel>
        )}
        {x.questions.map((q, i) => (
          <Panel key={q.key} className="gd-q">
            <div className="gd-q-top">
              <span className="gd-q-n">{i + 1}</span>
              <span className="gd-q-title">{q.label.trim() || "New question"}</span>
              <button type="button" className="g-icon-btn" aria-label="Move up" title="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button>
              <button type="button" className="g-icon-btn" aria-label="Move down" title="Move down" disabled={i === x.questions.length - 1} onClick={() => move(i, 1)}><ArrowDown /></button>
              <button type="button" className="g-icon-btn" aria-label="Remove question" title="Remove question" onClick={() => set({ questions: x.questions.filter((o) => o.key !== q.key) })}><Trash2 /></button>
            </div>
            <Row stack title="Question">
              <Counted value={q.label} max={lim("label", 45)}><input className="g-input" maxLength={lim("label", 45)} value={q.label} onChange={(e) => setQ(q.key, { label: e.target.value })} placeholder="Steam profile link" /></Counted>
            </Row>
            <Row stack title="Answer type" desc={TYPE_HELP[q.type]}>
              <select className="g-select" value={q.type} onChange={(e) => setQ(q.key, { type: e.target.value as QType })}>
                {types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </Row>
            <Row stack title="Help text" desc="Optional, shown under the question.">
              <Counted value={q.description} max={lim("description", 100)}><input className="g-input" maxLength={lim("description", 100)} value={q.description} onChange={(e) => setQ(q.key, { description: e.target.value })} placeholder="So we know where to send it" /></Counted>
            </Row>
            {(q.type === "short" || q.type === "long" || q.type === "select") && (
              <Row stack title="Placeholder" desc="Grey example text in the empty box.">
                <input className="g-input" maxLength={lim("placeholder", 100)} value={q.placeholder} onChange={(e) => setQ(q.key, { placeholder: e.target.value })} placeholder={q.type === "select" ? "Make a selection" : "https://steamcommunity.com/id/…"} />
              </Row>
            )}
            {(q.type === "select" || q.type === "radio") && (
              <Row stack title={q.type === "radio" ? "Choices" : "Options"} desc={q.type === "radio" ? "2 to 10." : `Up to ${lim("selectOptions", 25)}.`}>
                <Options list={q.options} max={q.type === "radio" ? lim("radioOptions", 10) : lim("selectOptions", 25)} each={lim("option", 100)} onChange={(options) => setQ(q.key, { options })} />
              </Row>
            )}
            {q.type === "checkbox"
              ? <p className="gd-q-note">A checkbox is always optional: Discord can&rsquo;t make one required. The answer comes through as Yes or No.</p>
              : <Row title="Required" desc="They can't send the form without it."><Toggle on={q.required} label="Required" onChange={(required) => setQ(q.key, { required })} /></Row>}
          </Panel>
        ))}
        {x.questions.length < lim("questions", 5) && (
          <button type="button" className="g-btn g-btn-dark gd-add" onClick={() => set({ questions: [...x.questions, blankQuestion()] })}><Plus />Add a question</button>
        )}
        {problems.length > 0 && <div className="gd-problems">{problems.map((p) => <p key={p}>{p}</p>)}</div>}
        <Panel className="mt-5">
          <SaveFoot
            dirty={dirty}
            saving={save.isPending}
            {...(!form && on ? { note: "No questions: giveaways won't have a form" } : {})}
            onDiscard={() => setDraft(null)}
            onSave={() => {
              if (problems.length) { toast.error(problems[0]!); return; }
              save.mutate({ design: data?.design ?? null, form }, { onSuccess: () => setDraft(null) });
            }}
          />
          {on && (
            <div className="gd-off">
              <button type="button" className="g-btn g-btn-dark g-btn-sm" disabled={save.isPending} onClick={() => save.mutate({ design: data?.design ?? null, form: null }, { onSuccess: () => setDraft(null) })}>Turn the winner form off</button>
            </div>
          )}
        </Panel>

      </div>

      <div className="gd-side">
        <SectionLabel>What winners see</SectionLabel>
        <Discord label="The result rival posts when the giveaway ends">
          <Result sample={sample} winText={data?.entry?.winText ?? null} hasForm={Boolean(form)} />
        </Discord>
        {form ? (
          <>
            <SectionLabel>The form</SectionLabel>
            <Modal form={form} />
          </>
        ) : (
          <div className="gd-empty mt-4"><Empty icon={ClipboardList} title="No form" text="Add a question to see the form here." /></div>
        )}
      </div>

      <div className="gd-more">
        <div className="gd-q-head">
          <SectionLabel>Answers</SectionLabel>
          {claims.data && <span className="g-count">{claims.data.items.length}</span>}
        </div>
        <Answers claims={claims} />
      </div>
    </div>
  );
}

function Options({ list, max, each, onChange }: { list: string[]; max: number; each: number; onChange: (next: string[]) => void }) {
  const rows = list.length ? list : [""];
  return (
    <div className="gd-opts">
      {rows.map((o, i) => (
        <div key={i} className="gd-opt">
          <input className="g-input" maxLength={each} value={o} placeholder={`Option ${i + 1}`} aria-label={`Option ${i + 1}`}
            onChange={(e) => { const next = [...rows]; next[i] = e.target.value; onChange(next); }}
            onKeyDown={(e) => { if (e.key === "Enter" && rows.length < max) { e.preventDefault(); onChange([...rows, ""]); } }} />
          <button type="button" className="g-icon-btn" aria-label={`Remove option ${i + 1}`} disabled={rows.length === 1 && !o} onClick={() => onChange(rows.filter((_, n) => n !== i))}><X /></button>
        </div>
      ))}
      {rows.length < max && <button type="button" className="g-btn g-btn-dark g-btn-sm gd-opt-add" onClick={() => onChange([...rows, ""])}><Plus />Add an option</button>}
    </div>
  );
}

/** The result rival posts in the channel when a giveaway with a form ends (announceResult in the bot). */
function Result({ sample, winText, hasForm }: { sample: ReturnType<typeof useSample>; winText: string | null; hasForm: boolean }) {
  const { names, vars } = sample;
  const tokens: Record<string, string> = { winners: `<@${WINNER_ID}>`, prize: vars["prize"]!, host: `<@${HOST_ID}>`, link: "", count: "1" };
  const own = winText ? winText.replace(/\{(winners|prize|host|link|count)\}/g, (_, k: string) => tokens[k] ?? "") : null;
  const text = `${own ?? `<@${WINNER_ID}> won **${vars["prize"]}**!`}${hasForm ? "\n-# The winner fills in the form below so the host can send the prize." : ""}`;
  return (
    <div className="gd-result-msg">
      <div className="gd-result-line">{!own && <BotIcon name="confetti" />}<Text text={text} names={names} /></div>
      <div className="cv-row">
        {hasForm && <span className="cv-btn" data-kind="primary"><BotIcon name="pen" /><span>Fill in winner form</span></span>}
        <span className="cv-btn" data-kind="secondary"><span>Giveaway message</span><ArrowUpRight aria-hidden /></span>
      </div>
    </div>
  );
}

/** Discord's form window, drawn as close as it looks in the app. Nothing in it can be sent from here. */
function Modal({ form }: { form: Form }) {
  return (
    <div className="gd-modal" role="img" aria-label="How the winner form looks in Discord">
      <div className="gd-modal-head"><span>{form.title}</span><X aria-hidden /></div>
      <div className="gd-modal-body">
        {form.questions.map((q) => (
          <div key={q.id} className="gd-mf">
            {q.type !== "checkbox" && <div className="gd-mf-label">{q.label}{q.required && <span className="gd-mf-req">*</span>}</div>}
            {q.type !== "checkbox" && q.description && <div className="gd-mf-help">{q.description}</div>}
            {q.type === "short" && <div className="gd-mf-box">{q.placeholder ?? ""}</div>}
            {q.type === "long" && <div className="gd-mf-box gd-mf-long">{q.placeholder ?? ""}</div>}
            {q.type === "select" && <div className="gd-mf-box gd-mf-select"><span>{q.placeholder ?? "Make a selection"}</span><ChevronDown aria-hidden /></div>}
            {q.type === "radio" && <div className="gd-mf-radios">{q.options.map((o) => <div key={o} className="gd-mf-radio"><i />{o}</div>)}</div>}
            {q.type === "checkbox" && (
              <div className="gd-mf-check"><i /><div><div className="gd-mf-label">{q.label}</div>{q.description && <div className="gd-mf-help">{q.description}</div>}</div></div>
            )}
          </div>
        ))}
      </div>
      <div className="gd-modal-foot"><span className="gd-mf-cancel">Cancel</span><span className="gd-mf-submit">Submit</span></div>
    </div>
  );
}

function when(d: string) {
  const s = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 1000));
  return s < 60 ? "just now" : s < 3600 ? `${Math.round(s / 60)}m ago` : s < 86400 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)}d ago`;
}

function Answers({ claims }: { claims: UseQueryResult<{ items: Claim[] }, Error> }) {
  if (claims.isPending) return <Loading />;
  if (claims.error) return <Problem error={claims.error} onRetry={() => void claims.refetch()} />;
  const items = claims.data.items;
  if (!items.length) return <Panel><Empty icon={ClipboardList} title="No answers yet" text="When a winner sends the form, their answers show up here as well. In Discord, the host can see them with `/giveaway claims`." /></Panel>;
  return (
    <div className="gd-answers">
      {items.map((c) => (
        <Panel key={c.id} className="gd-answer">
          <div className="gd-answer-top">
            {c.user.avatar ? <img src={c.user.avatar} alt="" className="g-avatar" /> : <span className="g-avatar grid place-items-center text-[12px] text-[#8d8d93]">{c.user.name.slice(0, 1).toUpperCase()}</span>}
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-medium">{c.user.name}{!c.winner && <span className="gd-rerolled">rerolled</span>}</div>
              <div className="truncate text-[13.5px] font-light text-[#8d8d93]">{c.prize} · {when(c.at)}</div>
            </div>
          </div>
          <dl className="gd-answer-list">
            {c.answers.map((a, i) => (
              <div key={i}><dt>{a.label}</dt><dd>{a.answer || <span className="gd-blank">No answer</span>}</dd></div>
            ))}
          </dl>
        </Panel>
      ))}
    </div>
  );
}
