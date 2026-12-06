import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Check, Copy, Eye, Lock, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { DiscordIcon } from "@/components/icons";
import { sessionQuery } from "@/lib/queries";
import { PREFIX } from "@/lib/site";

// The embed builder (ez-* styles, the last block of styles.css). Its shape since 01:31 on 2026-11-26, after hesis
// sent evict.bot's embed builder ("take inspiration", "roomier"): one editor card (the message above the embed, then
// General, Author, Fields and Footer as tabs, every limit counted), the embed drawn as Discord draws it beside it on
// wide screens, and on a phone a floating Preview / Copy JSON bar with the preview in a sheet. The arrangement is
// evict's; the words, colours and what the output does are rival's.
//
// What it copies is Discord's message JSON (content and one embed), because that is what rival reads: paste it after
// `,welcome embed`, `,goodbye embed` or `,boostmsg embed` (free; the bot's greetings fill in the variables), or into
// Import JSON in `,embed`. The old "copy script" line was a format rival never read, and the
// Components V2 mode is gone because rival can't take a V2 layout from a paste.

export const Route = createFileRoute("/embed")({
  head: () => ({
    meta: [
      { title: "Embed builder — rival" },
      { name: "description", content: "Build a Discord embed with a live preview, then copy it for rival's welcome, goodbye and boost messages." },
      { property: "og:title", content: "Embed builder — rival" },
      { property: "og:description", content: "Build a Discord embed with a live preview, then copy it for rival." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(sessionQuery),
  component: Embed,
});

type Field = { name: string; value: string; inline: boolean };
type Draft = {
  content: string;
  title: string;
  url: string;
  description: string;
  color: string;
  image: string;
  thumbnail: string;
  author: string;
  authorIcon: string;
  authorUrl: string;
  fields: Field[];
  footer: string;
  footerIcon: string;
};

const START: Draft = {
  content: "",
  title: "Welcome to {guild.name}",
  url: "",
  description: "Hey {user}, glad you found us. Read the rules, grab a role and say hi whenever you're ready.",
  color: "#c99bb0",
  image: "",
  thumbnail: "",
  author: "",
  authorIcon: "",
  authorUrl: "",
  fields: [],
  footer: "You're our {guild.count.ordinal} member",
  footerIcon: "",
};

/** Discord's own limits for each part of an embed. */
const MAX = { content: 2000, title: 256, description: 4096, author: 256, fieldName: 256, fieldValue: 1024, footer: 2048, fields: 25 };

/** The example each of the bot's greeting variables shows in the preview (the list is the bot's VARIABLES in modules/greetings/engine.js). */
const EXAMPLES: [string, string][] = [
  ["{guild.count.ordinal}", "1,204th"],
  ["{user.mention}", "@you"],
  ["{user.name}", "you"],
  ["{user.tag}", "you"],
  ["{user.id}", "123456789012345678"],
  ["{user.created}", "3 years ago"],
  ["{guild.name}", "your server"],
  ["{guild.count}", "1,204"],
  ["{guild.boosts}", "14"],
  ["{guild.tier}", "2"],
  ["{inviter}", "@a friend"],
  ["{invite.code}", "bounty"],
  ["{user}", "@you"],
];
const example = (text: string) => EXAMPLES.reduce((out, [token, value]) => out.replaceAll(token, value), text);

const TABS = ["General", "Author", "Fields", "Footer"] as const;
type Tab = (typeof TABS)[number];

function Embed() {
  const { data: session } = useSuspenseQuery(sessionQuery);
  if (!session) return <Locked />;
  return <Builder />;
}

function Top({ children }: { children?: ReactNode }) {
  return (
    <header className="cq-top ez-top">
      <span className="cq-kicker">Embed builder</span>
      <h1>Build an embed</h1>
      <p>Design an embed, see it exactly as your members will, and copy it straight into rival.</p>
      {children}
    </header>
  );
}

function Locked() {
  return (
    <main className="g-wrap ez pb-24">
      <Top />
      <div className="ez-card ez-locked">
        <span className="ez-lock" aria-hidden><Lock /></span>
        <h2>Log in to build embeds</h2>
        <p>Log in with Discord to use the embed builder and your dashboard.</p>
        <a href="/api/public/auth/login?next=%2Fembed" className="fl-btn"><DiscordIcon /> Continue with Discord</a>
      </div>
    </main>
  );
}

function Builder() {
  const [d, setD] = useState<Draft>(START);
  const [tab, setTab] = useState<Tab>("General");
  const [copied, setCopied] = useState(false);
  const [sheet, setSheet] = useState(false);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setD((old) => ({ ...old, [key]: value }));
  const json = useMemo(() => toJson(d), [d]);
  const copy = () => {
    void navigator.clipboard?.writeText(json).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // The sheet holds the page still and closes on Escape.
  useEffect(() => {
    if (!sheet) return;
    const before = document.body.style.overflow;
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setSheet(false);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", escape);
    return () => { document.body.style.overflow = before; window.removeEventListener("keydown", escape); };
  }, [sheet]);

  const field = (i: number, patch: Partial<Field>) => set("fields", d.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)));

  return (
    <main className="g-wrap ez pb-32">
      <Top />
      <hr className="cq-rule" />

      <div className="ez-grid">
        <section className="ez-card ez-editor" aria-label="Editor">
          <div className="ez-editor-head">
            <div>
              <h2>Editor</h2>
              <p>Everything that goes in one Discord embed.</p>
            </div>
            <button type="button" className="ez-reset" onClick={() => { setD(START); setTab("General"); }}><RotateCcw aria-hidden /> Reset</button>
          </div>

          <div className="ez-body">
            <Text label="Text before the embed" value={d.content} max={MAX.content} long placeholder="Optional. Sent as a normal message above it." onChange={(v) => set("content", v)} />

            <div className="ez-tabs" role="tablist" aria-label="Parts of the embed">
              {TABS.map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} data-on={tab === t || undefined} onClick={() => setTab(t)}>
                  {t}{t === "Fields" && d.fields.length > 0 && <span className="cq-n">{d.fields.length}</span>}
                </button>
              ))}
            </div>

            {tab === "General" && (
              <div className="ez-fields">
                <Text label="Title" value={d.title} max={MAX.title} placeholder="Welcome to {guild.name}" onChange={(v) => set("title", v)} />
                <Text label="Link on the title" value={d.url} placeholder="https://rival.cx" url onChange={(v) => set("url", v)} />
                <Text label="Description" value={d.description} max={MAX.description} long placeholder="What the embed says." onChange={(v) => set("description", v)} />
                <label className="ez-field">
                  <span className="ez-label">Accent colour</span>
                  <span className="ez-colour">
                    <span className="ez-swatch" style={{ background: d.color }}><input type="color" value={d.color} onChange={(e) => set("color", e.target.value)} aria-label="Pick a colour" /></span>
                    <input className="ez-input" value={d.color} onChange={(e) => set("color", e.target.value)} maxLength={7} spellCheck={false} aria-label="Colour as a hex code" />
                  </span>
                </label>
                <Text label="Large image" value={d.image} placeholder="https://… (optional)" url onChange={(v) => set("image", v)} />
                <Text label="Small image, top right" value={d.thumbnail} placeholder="https://… or {user.avatar}" url onChange={(v) => set("thumbnail", v)} />
              </div>
            )}

            {tab === "Author" && (
              <div className="ez-fields">
                <Text label="Name" value={d.author} max={MAX.author} placeholder="Shown in small type above the title" onChange={(v) => set("author", v)} />
                <Text label="Icon" value={d.authorIcon} placeholder="https://… or {guild.icon}" url onChange={(v) => set("authorIcon", v)} />
                <Text label="Link" value={d.authorUrl} placeholder="https://… (optional)" url onChange={(v) => set("authorUrl", v)} />
              </div>
            )}

            {tab === "Fields" && (
              <div className="ez-fields">
                {d.fields.length === 0 && <p className="ez-hint">Fields are small titled blocks under the description, up to {MAX.fields}. Inline ones sit side by side, three to a row.</p>}
                {d.fields.map((f, i) => (
                  <div key={i} className="ez-sub">
                    <div className="ez-sub-head">
                      <b>Field {i + 1}</b>
                      <label className="ez-check"><input type="checkbox" checked={f.inline} onChange={(e) => field(i, { inline: e.target.checked })} /> Inline</label>
                      <button type="button" className="ez-icon-btn" aria-label={`Remove field ${i + 1}`} onClick={() => set("fields", d.fields.filter((_, j) => j !== i))}><Trash2 /></button>
                    </div>
                    <Text label="Name" value={f.name} max={MAX.fieldName} placeholder="Rules" onChange={(v) => field(i, { name: v })} />
                    <Text label="Value" value={f.value} max={MAX.fieldValue} long placeholder="Be kind, no spam." onChange={(v) => field(i, { value: v })} />
                  </div>
                ))}
                {d.fields.length < MAX.fields && (
                  <button type="button" className="ez-add" onClick={() => set("fields", [...d.fields, { name: "", value: "", inline: false }])}><Plus aria-hidden /> Add a field</button>
                )}
              </div>
            )}

            {tab === "Footer" && (
              <div className="ez-fields">
                <Text label="Text" value={d.footer} max={MAX.footer} placeholder="Small text at the bottom" onChange={(v) => set("footer", v)} />
                <Text label="Icon" value={d.footerIcon} placeholder="https://… (optional)" url onChange={(v) => set("footerIcon", v)} />
              </div>
            )}

            <p className="ez-vars">Variables work in every box: <code>{"{user}"}</code> <code>{"{user.name}"}</code> <code>{"{guild.name}"}</code> <code>{"{guild.count}"}</code> and more, listed by <code>{PREFIX}welcome variables</code>.</p>
          </div>
        </section>

        <aside className="ez-side" aria-label="Preview">
          <div className="ez-card ez-preview-card">
            <PreviewHead />
            <Preview d={d} />
            <div className="ez-side-foot">
              <button type="button" className="fl-btn ez-copy" onClick={copy}>{copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy JSON"}</button>
            </div>
            <HowTo />
          </div>
        </aside>
      </div>

      {/* On a phone: the two things you need, floating at the foot of the screen. */}
      <div className="ez-dock">
        <button type="button" className="ez-dock-preview" onClick={() => setSheet(true)}><Eye aria-hidden /> Preview</button>
        <button type="button" className="ez-dock-copy" onClick={copy}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy JSON"}</button>
      </div>

      <div className="ez-over" data-open={sheet || undefined} aria-hidden={!sheet} data-noswipe="">
        <button type="button" className="ez-scrim" aria-label="Close the preview" tabIndex={sheet ? 0 : -1} onClick={() => setSheet(false)} />
        <div className="ez-sheet" role="dialog" aria-modal="true" aria-label="Preview">
          <div className="ez-sheet-head">
            <PreviewHead />
            <button type="button" className="ez-icon-btn" aria-label="Close" tabIndex={sheet ? 0 : -1} onClick={() => setSheet(false)}><X /></button>
          </div>
          <Preview d={d} />
          <div className="ez-sheet-foot">
            <button type="button" className="ez-dock-copy" tabIndex={sheet ? 0 : -1} onClick={copy}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy JSON"}</button>
          </div>
          <HowTo />
        </div>
      </div>
    </main>
  );
}

function PreviewHead() {
  return (
    <div className="ez-preview-head">
      <h2>Preview</h2>
      <p>Variables are filled in with examples.</p>
    </div>
  );
}

function HowTo() {
  return (
    <p className="ez-howto">
      Paste the JSON after <code>{PREFIX}welcome embed</code>, <code>{PREFIX}goodbye embed</code> or <code>{PREFIX}boostmsg embed</code>, or into Import JSON in <code>{PREFIX}embed</code>.
    </p>
  );
}

/** One labelled box with its count against Discord's limit. */
function Text({ label, value, onChange, max, long, placeholder, url }: { label: string; value: string; onChange: (v: string) => void; max?: number; long?: boolean; placeholder?: string; url?: boolean }) {
  const props = { value, placeholder, maxLength: max, spellCheck: !url, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return (
    <label className="ez-field">
      <span className="ez-label">{label}{max ? <span className="ez-count" data-near={value.length > max * 0.9 || undefined}>{value.length}/{max}</span> : null}</span>
      {long ? <textarea className="ez-input ez-area" rows={4} {...props} /> : <input className="ez-input" inputMode={url ? "url" : undefined} autoCapitalize={url ? "none" : undefined} {...props} />}
    </label>
  );
}

const isLink = (s: string) => /^https:\/\/\S+$/i.test(s.trim());
const asLink = (s: string) => {
  const t = s.trim();
  if (isLink(t)) return t;
  if (t === "{user.avatar}" || t === "{guild.icon}") return t;
  return "";
};

/** Discord's message JSON for the draft: only what is filled in, links only when they are https or a variable that becomes one. */
function toJson(d: Draft): string {
  const embed: Record<string, unknown> = {};
  if (d.title.trim()) embed["title"] = d.title.trim();
  if (isLink(d.url)) embed["url"] = d.url.trim();
  if (d.description.trim()) embed["description"] = d.description;
  const hex = /^#?[0-9a-f]{6}$/i.test(d.color.trim()) ? parseInt(d.color.trim().replace("#", ""), 16) : null;
  if (hex !== null) embed["color"] = hex;
  if (d.author.trim()) embed["author"] = { name: d.author.trim(), ...(asLink(d.authorIcon) ? { icon_url: asLink(d.authorIcon) } : {}), ...(isLink(d.authorUrl) ? { url: d.authorUrl.trim() } : {}) };
  const fields = d.fields.filter((f) => f.name.trim() && f.value.trim()).map((f) => ({ name: f.name.trim(), value: f.value, inline: f.inline }));
  if (fields.length) embed["fields"] = fields;
  if (asLink(d.image)) embed["image"] = { url: asLink(d.image) };
  if (asLink(d.thumbnail)) embed["thumbnail"] = { url: asLink(d.thumbnail) };
  if (d.footer.trim()) embed["footer"] = { text: d.footer.trim(), ...(asLink(d.footerIcon) ? { icon_url: asLink(d.footerIcon) } : {}) };
  const message: Record<string, unknown> = {};
  if (d.content.trim()) message["content"] = d.content;
  message["embeds"] = [embed];
  return JSON.stringify(message, null, 2);
}

/** The embed as Discord draws it, in Discord's own colours, with the variables shown as examples. No bot name or picture (hesis, 2026-11-23: only the embed). */
function Preview({ d }: { d: Draft }) {
  const shown = (s: string) => example(s);
  const pic = (s: string) => (isLink(s) ? s.trim() : "");
  const empty = !d.title && !d.description && !d.author && !d.footer && !pic(d.image) && !d.fields.length;
  const rows: Field[][] = [];
  for (const f of d.fields.filter((x) => x.name || x.value)) {
    const last = rows[rows.length - 1];
    if (f.inline && last && last.length < 3 && last.every((x) => x.inline)) last.push(f);
    else rows.push([f]);
  }
  return (
    <div className="ez-discord">
      {d.content && <p className="ez-d-content"><Rich text={shown(d.content)} /></p>}
      <div className="ez-d-embed" style={{ borderColor: /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : "#1e1f22" }}>
        <div className="ez-d-main">
          {d.author && (
            <div className="ez-d-author">
              {pic(d.authorIcon) && <img src={pic(d.authorIcon)} alt="" />}
              <span>{shown(d.author)}</span>
            </div>
          )}
          {d.title && <div className="ez-d-title" data-link={isLink(d.url) || undefined}>{shown(d.title)}</div>}
          {d.description && <div className="ez-d-desc"><Rich text={shown(d.description)} /></div>}
          {rows.length > 0 && (
            <div className="ez-d-fields">
              {rows.map((row, i) => (
                <div key={i} className="ez-d-row" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
                  {row.map((f, j) => (
                    <div key={j} className="ez-d-field">
                      <b>{shown(f.name) || "​"}</b>
                      <span><Rich text={shown(f.value)} /></span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
          {pic(d.image) && <img src={pic(d.image)} alt="" className="ez-d-image" />}
          {d.footer && (
            <div className="ez-d-foot">
              {pic(d.footerIcon) && <img src={pic(d.footerIcon)} alt="" />}
              <span>{shown(d.footer)}</span>
            </div>
          )}
          {empty && <div className="ez-d-desc ez-d-empty">An empty embed. Fill something in.</div>}
        </div>
        {(pic(d.thumbnail) || d.thumbnail.trim() === "{user.avatar}") && (
          <span className="ez-d-thumb">{pic(d.thumbnail) ? <img src={pic(d.thumbnail)} alt="" /> : <span aria-hidden>you</span>}</span>
        )}
      </div>
    </div>
  );
}

/** Discord's small markdown for the preview: **bold**, *italics*, __underline__, ~~strike~~, `code`, and mentions as pills. Everything else is text. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|`[^`]+`|\*[^*\n]+\*|@you|@a friend)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (/^\*\*.+\*\*$/.test(p)) return <b key={i}>{p.slice(2, -2)}</b>;
        if (/^__.+__$/.test(p)) return <u key={i}>{p.slice(2, -2)}</u>;
        if (/^~~.+~~$/.test(p)) return <s key={i}>{p.slice(2, -2)}</s>;
        if (/^`.+`$/.test(p)) return <code key={i}>{p.slice(1, -1)}</code>;
        if (/^\*[^*].*\*$/.test(p)) return <i key={i}>{p.slice(1, -1)}</i>;
        if (p === "@you" || p === "@a friend") return <span key={i} className="ez-d-mention">{p}</span>;
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}
