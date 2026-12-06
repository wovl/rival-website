/**
 * Tickets → Panels → Edit: everything on a posted ticket panel, with Discord's own panel drawn beside it.
 *
 * The bot already takes all of it (PUT guilds/:id/tickets/panels/:id in its modules/dashboard/collections.js,
 * checked by panelPatch) and draws the panel with panelMessage in modules/tickets/commands/ticket.js; the
 * preview here follows that function line by line. Saving edits the message in Discord straight away, and
 * nothing is saved when Discord refuses the new look (a broken emoji or picture link).
 *
 * Topics keep what this page doesn't show (their greeting, category and support roles): each topic is edited
 * as the whole object the bot sent, so saving never drops those.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, ChevronDown, Plus, Trash2, X } from "lucide-react";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";
import { botApi } from "@/lib/bot-api";
import { Panel, Row, SectionLabel, Seg, Toggle } from "@/components/g";
import { ChannelTag, SaveFoot, useBotGuild } from "./kit";
import { Text, type Names } from "./channel-chat";

export type PanelLook = {
  showIcon: boolean; divider: boolean; thumbnail: string | null; banner: string | null; bannerPosition: "top" | "bottom";
  footer: string | null; placeholder: string; buttonLabel: string | null; buttonEmoji: string | null;
  buttonStyle: "primary" | "secondary" | "success" | "danger"; welcomeTitle: string; welcomeColor: string | null; topicPicker: "button" | "menu";
};
type Topic = { value?: string; label: string; description?: string; emoji?: string; greeting?: string; categoryId?: string; supportRoleIds?: string[] };
type LinkBtn = { label: string; url: string; emoji?: string };
export type FullPanel = {
  id: number; title: string; description: string | null; color: string | null; channelId: string; messageId: string | null;
  options: Topic[]; links: LinkBtn[]; appearance: PanelLook;
};

const DEFAULT_BLURB = "Pick an option below and a private channel opens for you. Fill in the form with as much detail as you can — the more we know upfront, the faster we can help.";
const HEX = /^#?[0-9a-f]{6}$/i;
const HTTPS = /^https:\/\/\S+$/i;
const EMOJI = /^(<a?:\w{2,32}:\d{17,20}>|\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]{2})/u;
const NO_NAMES: Names = { users: {}, roles: {}, channels: {} };

/** Discord's four button colours, as Discord names them in its own app. */
const STYLES: { id: PanelLook["buttonStyle"]; label: string; colour: string }[] = [
  { id: "secondary", label: "Grey", colour: "#4e5058" },
  { id: "primary", label: "Blurple", colour: "#5865f2" },
  { id: "success", label: "Green", colour: "#248046" },
  { id: "danger", label: "Red", colour: "#da373c" },
];
const QUICK_EMOJI = ["🎫", "📩", "💬", "🛠️", "❓", "📝", "🔒", "⭐", "🎁", "🤝", "🚨", "💸"];

type Draft = {
  title: string; description: string; color: string; footer: string; showIcon: boolean; divider: boolean;
  banner: string; bannerPosition: "top" | "bottom"; thumbnail: string;
  buttonLabel: string; buttonEmoji: string; buttonStyle: PanelLook["buttonStyle"]; topicPicker: "button" | "menu"; placeholder: string;
  options: Topic[]; links: LinkBtn[];
};
const toDraft = (p: FullPanel): Draft => ({
  title: p.title, description: p.description ?? "", color: p.color ? `#${p.color}` : "", footer: p.appearance.footer ?? "",
  showIcon: p.appearance.showIcon, divider: p.appearance.divider, banner: p.appearance.banner ?? "", bannerPosition: p.appearance.bannerPosition,
  thumbnail: p.appearance.thumbnail ?? "", buttonLabel: p.appearance.buttonLabel ?? "", buttonEmoji: p.appearance.buttonEmoji ?? "",
  buttonStyle: p.appearance.buttonStyle, topicPicker: p.appearance.topicPicker, placeholder: p.appearance.placeholder,
  options: p.options.length ? p.options.map((o) => ({ ...o })) : [{ label: "Support" }], links: p.links.map((l) => ({ ...l })),
});
const blank = (v: string) => (v.trim() ? v.trim() : null);

/** What the bot's PUT takes. The look is sent whole, with what this page doesn't edit carried over. */
function toBody(x: Draft, p: FullPanel) {
  return {
    title: x.title.trim(), description: blank(x.description), color: HEX.test(x.color.trim()) ? x.color.trim().replace("#", "") : null,
    options: x.options.map((o) => {
      const out: Topic = { ...o, label: o.label.trim() };
      for (const k of ["description", "emoji"] as const) { if (!o[k]?.trim()) delete out[k]; else out[k] = o[k]!.trim(); }
      return out;
    }),
    links: x.links.map((l) => ({ label: l.label.trim(), url: l.url.trim(), ...(l.emoji?.trim() ? { emoji: l.emoji.trim() } : {}) })),
    appearance: {
      ...p.appearance, showIcon: x.showIcon, divider: x.divider, thumbnail: blank(x.thumbnail), banner: blank(x.banner), bannerPosition: x.bannerPosition,
      footer: blank(x.footer), placeholder: blank(x.placeholder), buttonLabel: blank(x.buttonLabel), buttonEmoji: blank(x.buttonEmoji),
      buttonStyle: x.buttonStyle, topicPicker: x.topicPicker,
    },
  };
}

function problemsOf(x: Draft): string[] {
  const out: string[] = [];
  if (!x.title.trim()) out.push("The panel needs a title.");
  if (x.color.trim() && !HEX.test(x.color.trim())) out.push("The accent colour must look like #c182a2.");
  if (x.banner.trim() && !HTTPS.test(x.banner.trim())) out.push("The banner must be an https:// link.");
  if (x.thumbnail.trim() && !HTTPS.test(x.thumbnail.trim())) out.push("The thumbnail must be an https:// link.");
  if (x.buttonEmoji.trim() && !EMOJI.test(x.buttonEmoji.trim())) out.push("The button emoji must be one emoji, or a server emoji like <:name:id>.");
  x.options.forEach((o, i) => {
    if (!o.label.trim()) out.push(`Topic ${i + 1} needs a name.`);
    if (o.emoji?.trim() && !EMOJI.test(o.emoji.trim())) out.push(`Topic ${i + 1}'s emoji must be one emoji.`);
  });
  x.links.forEach((l, i) => {
    if (!l.label.trim()) out.push(`Link ${i + 1} needs a label.`);
    if (!HTTPS.test(l.url.trim())) out.push(`Link ${i + 1} must be an https:// link.`);
  });
  return out;
}

/* ------------------------------------------------------------------ emoji, drawn */

function EmojiShown({ value, fallback }: { value: string | null | undefined; fallback?: ReactNode }) {
  const v = value?.trim();
  if (!v) return <>{fallback ?? null}</>;
  const custom = /^<(a?):(\w{2,32}):(\d{17,20})>$/.exec(v);
  if (custom) return <img src={`https://cdn.discordapp.com/emojis/${custom[3]}.${custom[1] ? "gif" : "webp"}?size=48`} alt={`:${custom[2]}:`} className="cv-emoji gd-ico" draggable={false} />;
  return <span className="tp-uni" aria-hidden>{v}</span>;
}
const BotIcon = ({ name }: { name: string }) => <img src={`/images/icons/bot/${name}.png`} alt="" className="cv-emoji gd-ico" draggable={false} />;

/** The panel as rival posts it (panelMessage in the bot's ticket.js). */
function PanelPreview({ x }: { x: Draft }) {
  const many = x.options.length > 1;
  const banner = x.banner.trim() && HTTPS.test(x.banner.trim()) ? <div className="cv-gallery" data-n="1"><img src={x.banner.trim()} alt="" /></div> : null;
  const thumb = x.thumbnail.trim() && HTTPS.test(x.thumbnail.trim()) ? x.thumbnail.trim() : null;
  const heading = (
    <div>
      <div className="cv-h cv-h2 tp-title">{x.showIcon && <BotIcon name="ticket2" />}<span>{x.title || "Support"}</span></div>
      <Text text={x.description.trim() || DEFAULT_BLURB} names={NO_NAMES} />
    </div>
  );
  const style = STYLES.find((s) => s.id === x.buttonStyle)?.id ?? "secondary";
  const colour = HEX.test(x.color.trim()) ? `#${x.color.trim().replace("#", "")}` : null;
  return (
    <div className="cv-card" style={colour ? ({ "--bar": colour } as CSSProperties) : undefined} data-bar={colour ? "" : undefined}>
      {x.bannerPosition === "top" && banner}
      {thumb ? <div className="cv-section"><div className="min-w-0 flex-1">{heading}</div><div className="cv-section-side"><img src={thumb} alt="" className="cv-thumb" /></div></div> : heading}
      {x.bannerPosition === "bottom" && banner}
      {x.divider && <div className="cv-rule" data-line="" />}
      {many && x.topicPicker === "menu" ? (
        <div className="tp-menu">
          <div className="cv-select"><span>{x.placeholder.trim() || "Select an option to get help"}</span><ChevronDown aria-hidden /></div>
          <div className="tp-menu-list" aria-hidden>
            {x.options.slice(0, 4).map((o, i) => (
              <div key={i} className="tp-menu-item">
                <EmojiShown value={o.emoji} fallback={<BotIcon name="chevron" />} />
                <div className="min-w-0"><div className="tp-menu-label">{o.label || `Topic ${i + 1}`}</div>{o.description && <div className="tp-menu-desc">{o.description}</div>}</div>
              </div>
            ))}
            {x.options.length > 4 && <div className="tp-menu-more">and {x.options.length - 4} more</div>}
          </div>
        </div>
      ) : (
        <div className="cv-row">
          <span className="cv-btn" data-kind={style}>
            <EmojiShown value={x.buttonEmoji} fallback={many ? null : <BotIcon name="ticket" />} />
            <span>{x.buttonLabel.trim() || (many ? "Open" : x.options[0]?.label || "Open a ticket")}</span>
          </span>
        </div>
      )}
      {x.links.length > 0 && (
        <div className="cv-row">
          {x.links.slice(0, 5).map((l, i) => <span key={i} className="cv-btn" data-kind="link"><EmojiShown value={l.emoji} /><span>{l.label || "Link"}</span><ArrowUpRight aria-hidden /></span>)}
        </div>
      )}
      {x.footer.trim() && <Text text={`-# ${x.footer.trim()}`} names={NO_NAMES} />}
    </div>
  );
}

/* ------------------------------------------------------------------ the editor */

function EmojiField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="tp-emoji">
      <div className="tp-emoji-top">
        <span className="tp-emoji-now" aria-hidden><EmojiShown value={value} fallback={<span className="tp-emoji-none">none</span>} /></span>
        <input className="g-input" value={value} maxLength={64} onChange={(e) => onChange(e.target.value)} placeholder="🎫 or <:name:id>" aria-label={label} />
        {value && <button type="button" className="g-icon-btn" aria-label="No emoji" title="No emoji" onClick={() => onChange("")}><X /></button>}
      </div>
      <div className="tp-emoji-quick">{QUICK_EMOJI.map((e) => <button key={e} type="button" className="tp-emoji-pick" data-on={value === e || undefined} onClick={() => onChange(e)} aria-label={`Use ${e}`}>{e}</button>)}</div>
    </div>
  );
}

export function TicketPanelEditor({ guildId, panel, onClose }: { guildId: string; panel: FullPanel; onClose: () => void }) {
  const guild = useBotGuild(guildId);
  const queryClient = useQueryClient();
  const saved = useMemo(() => toDraft(panel), [panel]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const x = draft ?? saved;
  const set = (patch: Partial<Draft>) => setDraft({ ...x, ...patch });
  const setTopic = (i: number, patch: Partial<Topic>) => set({ options: x.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  const setLink = (i: number, patch: Partial<LinkBtn>) => set({ links: x.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const save = useMutation({
    mutationFn: () => botApi<{ panel: FullPanel }>(`guilds/${guildId}/tickets/panels/${panel.id}`, { method: "PUT", body: toBody(x, panel) }),
    onSuccess: () => { setDraft(null); toast.success("Saved. The panel in Discord is updated."); void queryClient.invalidateQueries({ queryKey: ["list", guildId, "tickets", ""] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const problems = problemsOf(x);
  const dirty = JSON.stringify(toBody(x, panel)) !== JSON.stringify(toBody(saved, panel));
  const many = x.options.length > 1;

  return (
    <div>
      <button type="button" className="tp-back" onClick={onClose}><ArrowLeft /> All panels</button>
      <p className="g-text tp-where">The panel in <ChannelTag guild={guild.data} id={panel.channelId} />. Saving changes the message in Discord straight away.</p>
    <div className="gd tp">
      <div className="gd-edit">

        <SectionLabel>Text</SectionLabel>
        <Panel>
          <Row stack title="Title"><input className="g-input" maxLength={256} value={x.title} onChange={(e) => set({ title: e.target.value })} placeholder="Support" /></Row>
          <Row stack title="Description" desc="Discord's markdown works: **bold**, *italic*, > quotes, -# small print. Empty uses rival's own line.">
            <textarea className="g-area gd-area" maxLength={2000} value={x.description} onChange={(e) => set({ description: e.target.value })} placeholder={DEFAULT_BLURB} />
          </Row>
          <Row stack title="Footer" desc="Small grey print at the bottom. Empty for none."><input className="g-input" maxLength={200} value={x.footer} onChange={(e) => set({ footer: e.target.value })} placeholder="Staff reply within a day" /></Row>
          <Row title="Ticket icon" desc="rival's ticket icon before the title."><Toggle on={x.showIcon} onChange={(v) => set({ showIcon: v })} label="Ticket icon" /></Row>
        </Panel>

        <SectionLabel>Button</SectionLabel>
        <Panel>
          {many && (
            <Row stack title="How people pick a topic" desc="One button that asks for the topic privately, or the topics as a dropdown on the panel.">
              <Seg label="How people pick a topic" value={x.topicPicker} onChange={(v) => set({ topicPicker: v })} items={[{ id: "button", label: "One button" }, { id: "menu", label: "Dropdown" }]} />
            </Row>
          )}
          {many && x.topicPicker === "menu" ? (
            <Row stack title="Dropdown text" desc="What the closed dropdown says."><input className="g-input" maxLength={150} value={x.placeholder} onChange={(e) => set({ placeholder: e.target.value })} placeholder="Select an option to get help" /></Row>
          ) : (
            <>
              <Row stack title="Button text" desc={many ? "Empty says Open." : "Empty uses the topic's name."}><input className="g-input" maxLength={80} value={x.buttonLabel} onChange={(e) => set({ buttonLabel: e.target.value })} placeholder={many ? "Open" : x.options[0]?.label || "Open a ticket"} /></Row>
              <Row stack title="Button emoji" desc="One emoji, or one of this server's own as <:name:id>. Empty uses rival's ticket icon."><EmojiField value={x.buttonEmoji} onChange={(v) => set({ buttonEmoji: v })} label="Button emoji" /></Row>
              <Row stack title="Button colour" desc="Discord lets bots use these four.">
                <div className="tp-styles" role="radiogroup" aria-label="Button colour">
                  {STYLES.map((s) => (
                    <button key={s.id} type="button" role="radio" aria-checked={x.buttonStyle === s.id} className="tp-style" data-on={x.buttonStyle === s.id || undefined} onClick={() => set({ buttonStyle: s.id })}>
                      <span className="tp-style-dot" style={{ background: s.colour }} />{s.label}
                    </button>
                  ))}
                </div>
              </Row>
            </>
          )}
        </Panel>

        <SectionLabel>Topics</SectionLabel>
        <Panel>
          {x.options.map((o, i) => (
            <div key={i} className="tp-topic">
              <div className="tp-topic-head"><span className="gd-q-n">{i + 1}</span><span className="gd-q-title">{o.label || `Topic ${i + 1}`}</span>
                {x.options.length > 1 && <button type="button" className="g-icon-btn" aria-label={`Remove topic ${i + 1}`} onClick={() => set({ options: x.options.filter((_, j) => j !== i) })}><Trash2 /></button>}
              </div>
              <div className="tp-topic-fields">
                <input className="g-input" maxLength={80} value={o.label} onChange={(e) => setTopic(i, { label: e.target.value })} placeholder="Name, e.g. Report a member" aria-label={`Topic ${i + 1} name`} />
                <input className="g-input" maxLength={100} value={o.description ?? ""} onChange={(e) => setTopic(i, { description: e.target.value })} placeholder="A line under it in the dropdown" aria-label={`Topic ${i + 1} description`} />
                <EmojiField value={o.emoji ?? ""} onChange={(v) => setTopic(i, { emoji: v })} label={`Topic ${i + 1} emoji`} />
              </div>
            </div>
          ))}
          <div className="g-foot">
            <span className="g-foot-note">Greetings, categories and support roles per topic stay as set with <code className="g-code">/ticket setup</code>.</span>
            <button type="button" className="g-btn g-btn-dark g-btn-sm" disabled={x.options.length >= 25} onClick={() => set({ options: [...x.options, { label: "" }] })}><Plus /> Add topic</button>
          </div>
        </Panel>

        <SectionLabel>Look</SectionLabel>
        <Panel>
          <Row stack title="Accent colour" desc="The stripe down the side. Empty for none.">
            <div className="gd-colour">
              <label className="gd-swatch" style={{ "--sw": HEX.test(x.color.trim()) ? `#${x.color.trim().replace("#", "")}` : "transparent" } as CSSProperties} data-none={!HEX.test(x.color.trim()) || undefined}>
                <input type="color" aria-label="Pick a colour" value={HEX.test(x.color.trim()) ? `#${x.color.trim().replace("#", "")}` : "#c182a2"} onChange={(e) => set({ color: e.target.value })} />
              </label>
              <input className="g-input gd-hex" maxLength={7} value={x.color} onChange={(e) => set({ color: e.target.value })} placeholder="#c182a2" aria-label="Accent colour as hex" />
              {x.color && <button type="button" className="g-icon-btn" aria-label="No colour" title="No colour" onClick={() => set({ color: "" })}><X /></button>}
            </div>
          </Row>
          <Row stack title="Banner" desc="A wide picture. An https:// link to an image.">
            <input className="g-input" inputMode="url" value={x.banner} onChange={(e) => set({ banner: e.target.value })} placeholder="https://…" />
            {x.banner.trim() && <Seg className="mt-3" label="Banner position" value={x.bannerPosition} onChange={(v) => set({ bannerPosition: v })} items={[{ id: "top", label: "Above the text" }, { id: "bottom", label: "Below the text" }]} />}
          </Row>
          <Row stack title="Thumbnail" desc="A small picture beside the title."><input className="g-input" inputMode="url" value={x.thumbnail} onChange={(e) => set({ thumbnail: e.target.value })} placeholder="https://…" /></Row>
          <Row title="Line above the button" desc="A thin rule between the text and the button."><Toggle on={x.divider} onChange={(v) => set({ divider: v })} label="Line above the button" /></Row>
        </Panel>

        <SectionLabel>Link buttons</SectionLabel>
        <Panel>
          {x.links.map((l, i) => (
            <div key={i} className="tp-link">
              <input className="g-input" maxLength={40} value={l.label} onChange={(e) => setLink(i, { label: e.target.value })} placeholder="Rules" aria-label={`Link ${i + 1} label`} />
              <input className="g-input" inputMode="url" maxLength={500} value={l.url} onChange={(e) => setLink(i, { url: e.target.value })} placeholder="https://…" aria-label={`Link ${i + 1} address`} />
              <input className="g-input tp-link-emoji" maxLength={64} value={l.emoji ?? ""} onChange={(e) => setLink(i, { emoji: e.target.value })} placeholder="📜" aria-label={`Link ${i + 1} emoji`} />
              <button type="button" className="g-icon-btn" aria-label={`Remove link ${i + 1}`} onClick={() => set({ links: x.links.filter((_, j) => j !== i) })}><Trash2 /></button>
            </div>
          ))}
          <div className="g-foot">
            <span className="g-foot-note">Grey buttons under the panel that open a page. Up to 5.</span>
            <button type="button" className="g-btn g-btn-dark g-btn-sm" disabled={x.links.length >= 5} onClick={() => set({ links: [...x.links, { label: "", url: "" }] })}><Plus /> Add link</button>
          </div>
        </Panel>

        {problems.length > 0 && dirty && <div className="gd-problems">{problems.map((p) => <p key={p}>{p}</p>)}</div>}
        <Panel className="mt-5">
          <SaveFoot dirty={dirty} saving={save.isPending} onDiscard={() => setDraft(null)} onSave={() => { if (problems.length) { toast.error(problems[0]!); return; } save.mutate(); }} />
        </Panel>
      </div>

      <div className="gd-side">
        <div className="gd-side-head"><SectionLabel>Preview</SectionLabel></div>
        <div className="gd-discord" role="img" aria-label="How the ticket panel will look in Discord"><PanelPreview x={x} /></div>
        <p className="gd-note">Drawn the way rival posts it. Custom emoji show once they&rsquo;re written as &lt;:name:id&gt;.</p>
      </div>
    </div>
    </div>
  );
}
