// A channel's messages in "My server", drawn the way Discord draws them (hesis, 18:10 and 18:13 on
// 2026-11-23, with screenshots of Discord's own app: "make it so discord messages are shown in this",
// "make sure the 'my server' is as discord like as possible").
//
// The bot reads the messages (its modules/dashboard/channelview.js) and only for someone who can read
// that channel in Discord itself; this file draws what it sends: avatars, names in their role colour with
// the role's icon, the APP tag, replies, pictures and files, embeds, Components V2 cards with their
// buttons, reactions, Discord's own system lines, and a line between days. The newest page is asked for
// again every few seconds while the tab is in front, and older pages load as you scroll up.
//
// Buttons and menus inside messages are drawn but do nothing here. The box at the bottom sends a message
// into the real channel, and rival is the one that sends it (hesis, 20:12 on 2026-11-24: "the chats come
// from rival"): the bot's channelview.js sendAsBounty checks you could send there in Discord yourself,
// applies slowmode and pings by your own rights, and posts as rival. It never sends under your name.
// Every picture comes from Discord's own hosts (the bot hands out nothing else), so opening a channel
// here contacts nobody but Discord. Styles: "cv-" in styles.css.
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChevronDown, CornerUpRight, FileText, Loader2, Pin, SendHorizontal } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { botApi } from "@/lib/bot-api";

/* ------------------------------------------------------------------ what the bot sends */

type Emoji = { id: string | null; name: string; animated: boolean };
type Media = { url: string; width: number | null; height: number | null };
type Author = { id: string; name: string; avatar: string | null; bot: boolean; verified: boolean; color: string | null; color2: string | null; roleIcon: { url: string | null; emoji: string | null; name: string } | null };
type Attachment = { name: string; url: string; proxy: string | null; size: number; kind: "image" | "video" | "audio" | "file"; width: number | null; height: number | null; spoiler: boolean };
type Embed = {
  type: string; color: string | null; author: { name: string; icon: string | null; url: string | null } | null; provider: string | null; title: string | null; url: string | null;
  description: string | null; fields: { name: string; value: string; inline: boolean }[]; image: Media | null; thumbnail: Media | null; video: boolean; footer: { text: string; icon: string | null } | null; at: string | null;
};
export type Comp =
  | { type: "row"; items: Comp[] }
  | { type: "button"; label: string; emoji: Emoji | null; style: number; url: string | null; disabled: boolean }
  | { type: "select"; placeholder: string }
  | { type: "section"; items: Comp[]; accessory: Comp | null }
  | { type: "text"; content: string }
  | ({ type: "thumb" } & Media)
  | { type: "gallery"; items: Media[] }
  | { type: "file"; name: string; url: string | null; size: number }
  | { type: "rule"; line: boolean; big: boolean }
  | { type: "card"; color: string | null; items: Comp[] };
type Message = {
  id: string; at: string; edited: boolean; pinned: boolean; system: string | null; forwarded: boolean; author: Author; content: string;
  attachments: Attachment[]; embeds: Embed[]; components: Comp[]; stickers: { name: string; url: string | null }[]; reactions: { emoji: Emoji; count: number }[];
  reply: { id: string | null; author: Author | null; content: string; more: boolean } | null;
};
export type Names = { users: Record<string, string>; roles: Record<string, { name: string; color: string | null }>; channels: Record<string, string> };
type Page = { channel: { id: string; name: string; type: number; topic: string | null }; messages: Message[]; names: Names; more: boolean };

const NO_NAMES: Names = { users: {}, roles: {}, channels: {} };

/* ------------------------------------------------------------------ times, as Discord writes them */

const two = (n: number) => String(n).padStart(2, "0");
const clock = (d: Date) => `${d.getHours() % 12 || 12}:${two(d.getMinutes())} ${d.getHours() < 12 ? "AM" : "PM"}`;
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
/** Today: the time. Yesterday: "Yesterday at". Before that: the date and the time. */
function stamp(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (sameDay(d, now)) return clock(d);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (sameDay(d, yesterday)) return `Yesterday at ${clock(d)}`;
  return `${d.getMonth() + 1}/${d.getDate()}/${String(d.getFullYear()).slice(2)}, ${clock(d)}`;
}
const dayLine = (d: Date) => d.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
function ago(d: Date) {
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  const past = s >= 0;
  const n = Math.abs(s);
  const [v, unit] = n < 60 ? [n, "second"] : n < 3600 ? [Math.round(n / 60), "minute"] : n < 86_400 ? [Math.round(n / 3600), "hour"] : n < 2_592_000 ? [Math.round(n / 86_400), "day"] : n < 31_536_000 ? [Math.round(n / 2_592_000), "month"] : [Math.round(n / 31_536_000), "year"];
  const words = `${v} ${unit}${v === 1 ? "" : "s"}`;
  return past ? `${words} ago` : `in ${words}`;
}
function timeTag(unix: number, style: string) {
  const d = new Date(unix * 1000);
  if (Number.isNaN(d.getTime())) return "";
  if (style === "R") return ago(d);
  if (style === "t" || style === "T") return clock(d);
  if (style === "d") return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
  if (style === "D") return dayLine(d);
  return `${dayLine(d)} at ${clock(d)}`;
}
const size = (n: number) => (n >= 1_048_576 ? `${(n / 1_048_576).toFixed(2)} MB` : n >= 1024 ? `${(n / 1024).toFixed(2)} KB` : `${n} bytes`);

/* ------------------------------------------------------------------ Discord's markdown */

const emojiSrc = (e: { id: string; animated?: boolean }, px = 48) => `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "webp"}?size=${px}`;

const INLINE = new RegExp([
  "(<a?:\\w{2,32}:\\d{17,20}>)",              // 1 custom emoji
  "<@!?(\\d{17,20})>",                         // 2 someone
  "<@&(\\d{17,20})>",                          // 3 a role
  "<#(\\d{17,20})>",                           // 4 a channel
  "<t:(-?\\d{1,13})(?::([tTdDfFR]))?>",        // 5, 6 a time
  "<\\/([\\w -]{1,64}):\\d{17,20}>",           // 7 a slash command
  "(@everyone|@here)",                         // 8
  "\\|\\|(.+?)\\|\\|",                         // 9 spoiler
  "\\*\\*(.+?)\\*\\*",                         // 10 bold
  "__(.+?)__",                                 // 11 underline
  "\\*(?!\\s)(.+?)\\*",                        // 12 italic
  "(?<!\\w)_(?!\\s)(.+?)_(?!\\w)",             // 13 italic
  "~~(.+?)~~",                                 // 14 strike
  "`([^`]+)`",                                 // 15 code
  "\\[([^\\]]{1,300})\\]\\(<?(https?:\\/\\/[^\\s)>]+)>?\\)", // 16, 17 a named link
  "<?(https?:\\/\\/[^\\s<>]+[^\\s<>.,:;\"')\\]])>?",        // 18 a bare link
].join("|"), "g");

function inline(text: string, names: Names, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const plain = (s: string) => s.replace(/\\([*_~`\\|>#<-])/g, "$1");
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(plain(text.slice(last, at)));
    const k = `${key}-${n++}`;
    if (m[1]) {
      const [, anim, name, id] = /^<(a?):(\w+):(\d+)>$/.exec(m[1])!;
      out.push(<img key={k} src={emojiSrc({ id: id!, animated: Boolean(anim) })} alt={`:${name}:`} title={`:${name}:`} className="cv-emoji" loading="lazy" draggable={false} />);
    } else if (m[2]) out.push(<span key={k} className="cv-at">@{names.users[m[2]] ?? "unknown-user"}</span>);
    else if (m[3]) {
      const role = names.roles[m[3]];
      out.push(<span key={k} className="cv-at" style={role?.color ? ({ "--at": role.color } as CSSProperties) : undefined} data-tint={role?.color ? "" : undefined}>@{role?.name ?? "unknown-role"}</span>);
    } else if (m[4]) out.push(<span key={k} className="cv-at">#{names.channels[m[4]] ?? "unknown"}</span>);
    else if (m[5]) out.push(<time key={k} className="cv-time-tag" dateTime={new Date(Number(m[5]) * 1000).toISOString?.()}>{timeTag(Number(m[5]), m[6] ?? "f")}</time>);
    else if (m[7]) out.push(<span key={k} className="cv-at">/{m[7]}</span>);
    else if (m[8]) out.push(<span key={k} className="cv-at">{m[8]}</span>);
    else if (m[9]) out.push(<Spoiler key={k}>{inline(m[9], names, k)}</Spoiler>);
    else if (m[10]) out.push(<strong key={k}>{inline(m[10], names, k)}</strong>);
    else if (m[11]) out.push(<u key={k}>{inline(m[11], names, k)}</u>);
    else if (m[12] || m[13]) out.push(<em key={k}>{inline((m[12] ?? m[13])!, names, k)}</em>);
    else if (m[14]) out.push(<s key={k}>{inline(m[14], names, k)}</s>);
    else if (m[15]) out.push(<code key={k} className="cv-code">{m[15]}</code>);
    else if (m[16] && m[17]) out.push(<a key={k} href={m[17]} target="_blank" rel="noopener noreferrer nofollow" className="cv-link">{inline(m[16], names, k)}</a>);
    else if (m[18]) out.push(<a key={k} href={m[18]} target="_blank" rel="noopener noreferrer nofollow" className="cv-link">{m[18]}</a>);
    last = at + m[0].length;
  }
  if (last < text.length) out.push(plain(text.slice(last)));
  return out;
}

function Spoiler({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);
  return <span className="cv-spoiler" data-shown={shown || undefined} role="button" tabIndex={0} aria-label={shown ? undefined : "Spoiler: press to show"} onClick={() => setShown(true)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setShown(true); }}>{children}</span>;
}

/** Text with Discord's blocks: headings, small print, quotes, lists and code. Also drawn by the giveaway designer's preview. */
export function Text({ text, names, className }: { text: string; names: Names; className?: string }) {
  const out: ReactNode[] = [];
  let code: string[] | null = null;
  // One message is only emoji: Discord shows them large.
  const jumbo = /^(?:\s*(?:<a?:\w{2,32}:\d{17,20}>|\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*)){1,27}\s*$/u.test(text);
  text.split("\n").forEach((line, i) => {
    const fence = line.trim().startsWith("```");
    if (fence) {
      if (code) { out.push(<pre key={i} className="cv-pre">{code.join("\n")}</pre>); code = null; return; }
      const rest = line.trim().slice(3);
      // ```text``` on one line
      if (rest.endsWith("```") && rest.length > 3) { out.push(<pre key={i} className="cv-pre">{rest.slice(0, -3)}</pre>); return; }
      code = [];
      return;
    }
    if (code) { code.push(line); return; }
    const h = /^(#{1,3}) (.*)$/.exec(line);
    const num = /^(\s*)(\d{1,3})\. (.*)$/.exec(line);
    if (h) out.push(<div key={i} className={`cv-h cv-h${h[1]!.length}`}>{inline(h[2]!, names, `l${i}`)}</div>);
    else if (line.startsWith("-# ")) out.push(<div key={i} className="cv-sub">{inline(line.slice(3), names, `l${i}`)}</div>);
    else if (line.startsWith("> ")) out.push(<div key={i} className="cv-quote">{inline(line.slice(2), names, `l${i}`)}</div>);
    else if (/^\s*[-*] /.test(line)) out.push(<div key={i} className="cv-li">{inline(line.replace(/^\s*[-*] /, ""), names, `l${i}`)}</div>);
    else if (num) out.push(<div key={i} className="cv-ol"><span>{num[2]}.</span><div>{inline(num[3]!, names, `l${i}`)}</div></div>);
    else if (!line.trim()) out.push(<div key={i} className="cv-gap" />);
    else out.push(<div key={i}>{inline(line, names, `l${i}`)}</div>);
  });
  if (code) out.push(<pre key="open" className="cv-pre">{(code as string[]).join("\n")}</pre>);
  return <div className={`cv-text${className ? ` ${className}` : ""}`} data-jumbo={jumbo || undefined}>{out}</div>;
}

/* ------------------------------------------------------------------ pieces of a message */

function EmojiMark({ emoji, px = 20 }: { emoji: Emoji; px?: number }) {
  return emoji.id ? <img src={emojiSrc({ id: emoji.id, animated: emoji.animated })} alt={`:${emoji.name}:`} width={px} height={px} className="cv-emoji-mark" loading="lazy" draggable={false} /> : <span className="cv-emoji-mark" aria-hidden>{emoji.name}</span>;
}

/** A picture at the size Discord would give it, with its space kept before it loads so the list never jumps. */
function Picture({ media, link, alt, max = 400, className }: { media: Media; link?: string; alt: string; max?: number; className?: string }) {
  const w = media.width && media.height ? Math.min(max, media.width, Math.round((350 * media.width) / media.height)) : null;
  const style: CSSProperties | undefined = w && media.width && media.height ? { width: w, aspectRatio: `${media.width} / ${media.height}` } : undefined;
  const img = <img src={media.url} alt={alt} loading="lazy" decoding="async" style={style} className={`cv-img${className ? ` ${className}` : ""}`} />;
  return link ? <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="cv-img-link">{img}</a> : img;
}

function Files({ list }: { list: Attachment[] }) {
  if (!list.length) return null;
  return (
    <div className="cv-files">
      {list.map((a, i) => {
        if (a.kind === "image") return <SpoilerBox key={i} on={a.spoiler}><Picture media={{ url: a.proxy ?? a.url, width: a.width, height: a.height }} link={a.url} alt={a.name} /></SpoilerBox>;
        if (a.kind === "video") return <video key={i} className="cv-video" src={a.url} controls preload="metadata" style={a.width && a.height ? { aspectRatio: `${a.width} / ${a.height}` } : undefined} />;
        if (a.kind === "audio") return <div key={i} className="cv-file cv-file-audio"><span className="cv-file-name">{a.name}</span><audio src={a.url} controls preload="none" /></div>;
        return (
          <a key={i} href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="cv-file">
            <FileText aria-hidden />
            <span className="min-w-0"><span className="cv-file-name">{a.name}</span><span className="cv-file-size">{size(a.size)}</span></span>
          </a>
        );
      })}
    </div>
  );
}
function SpoilerBox({ on, children }: { on: boolean; children: ReactNode }) {
  const [shown, setShown] = useState(!on);
  if (shown) return <>{children}</>;
  return <button type="button" className="cv-spoiler-box" onClick={() => setShown(true)}><span aria-hidden>{children}</span><b>SPOILER</b></button>;
}

function EmbedCard({ e, names, k }: { e: Embed; names: Names; k: string }) {
  // A link that is only a picture or a GIF shows as the picture, without a card.
  if ((e.type === "image" || e.type === "gifv") && (e.thumbnail || e.image)) return <Picture media={(e.image ?? e.thumbnail)!} {...(e.url ? { link: e.url } : {})} alt="" />;
  return (
    <div className="cv-embed" style={e.color ? ({ "--bar": e.color } as CSSProperties) : undefined}>
      <div className="cv-embed-main">
        <div className="min-w-0 flex-1">
          {e.provider && <div className="cv-embed-provider">{e.provider}</div>}
          {e.author && <div className="cv-embed-author">{e.author.icon && <img src={e.author.icon} alt="" loading="lazy" />}<span>{e.author.name}</span></div>}
          {e.title && (e.url ? <a href={e.url} target="_blank" rel="noopener noreferrer nofollow" className="cv-embed-title cv-link">{inline(e.title, names, `${k}t`)}</a> : <div className="cv-embed-title">{inline(e.title, names, `${k}t`)}</div>)}
          {e.description && <Text text={e.description} names={names} className="cv-embed-desc" />}
          {e.fields.length > 0 && (
            <div className="cv-embed-fields">
              {e.fields.map((f, i) => <div key={i} data-inline={f.inline || undefined}><b>{inline(f.name, names, `${k}f${i}`)}</b><Text text={f.value} names={names} /></div>)}
            </div>
          )}
        </div>
        {e.thumbnail && !e.video && e.type !== "article" && <img src={e.thumbnail.url} alt="" loading="lazy" className="cv-embed-thumb" />}
      </div>
      {e.image && <Picture media={e.image} alt="" className="cv-embed-img" />}
      {!e.image && e.thumbnail && (e.video || e.type === "article") && <Picture media={e.thumbnail} {...(e.url ? { link: e.url } : {})} alt="" className="cv-embed-img" />}
      {(e.footer || e.at) && (
        <div className="cv-embed-foot">
          {e.footer?.icon && <img src={e.footer.icon} alt="" loading="lazy" />}
          <span>{[e.footer?.text, e.at ? stamp(e.at) : null].filter(Boolean).join(" • ")}</span>
        </div>
      )}
    </div>
  );
}

const BUTTON = { 1: "primary", 2: "secondary", 3: "success", 4: "danger", 5: "link", 6: "premium" } as Record<number, string>;

/** A component from a message. Buttons and menus are drawn, not wired: they belong to the bot that sent them. */
export function Part({ c, names, k }: { c: Comp; names: Names; k: string }): ReactNode {
  switch (c.type) {
    case "row": return <div className="cv-row">{c.items.map((item, i) => <Part key={i} c={item} names={names} k={`${k}r${i}`} />)}</div>;
    case "button": {
      const inside = <>{c.emoji && <EmojiMark emoji={c.emoji} px={18} />}{c.label && <span>{c.label}</span>}{c.url && <ArrowUpRight aria-hidden />}</>;
      const kind = BUTTON[c.style] ?? "secondary";
      return c.url
        ? <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="cv-btn" data-kind={kind}>{inside}</a>
        : <span className="cv-btn" data-kind={kind} data-off={c.disabled || undefined} title="Buttons work in Discord">{inside}</span>;
    }
    case "select": return <div className="cv-select" title="Menus work in Discord"><span>{c.placeholder}</span><ChevronDown aria-hidden /></div>;
    case "section": return (
      <div className="cv-section">
        <div className="min-w-0 flex-1">{c.items.map((item, i) => <Part key={i} c={item} names={names} k={`${k}s${i}`} />)}</div>
        {c.accessory && <div className="cv-section-side"><Part c={c.accessory} names={names} k={`${k}a`} /></div>}
      </div>
    );
    case "text": return <Text text={c.content} names={names} />;
    case "thumb": return <img src={c.url} alt="" loading="lazy" className="cv-thumb" />;
    case "gallery": return <div className="cv-gallery" data-n={Math.min(c.items.length, 4)}>{c.items.map((m, i) => <img key={i} src={m.url} alt="" loading="lazy" style={c.items.length === 1 && m.width && m.height ? { aspectRatio: `${m.width} / ${m.height}` } : undefined} />)}</div>;
    case "file": return c.url ? <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="cv-file"><FileText aria-hidden /><span className="min-w-0"><span className="cv-file-name">{c.name}</span>{c.size > 0 && <span className="cv-file-size">{size(c.size)}</span>}</span></a> : null;
    case "rule": return <div className="cv-rule" data-line={c.line || undefined} data-big={c.big || undefined} />;
    case "card": return <div className="cv-card" style={c.color ? ({ "--bar": c.color } as CSSProperties) : undefined} data-bar={c.color ? "" : undefined}>{c.items.map((item, i) => <Part key={i} c={item} names={names} k={`${k}c${i}`} />)}</div>;
  }
}

/** A name in its role colour: one colour, or two as a gradient. */
function Name({ a, className }: { a: Author; className: string }) {
  const style: CSSProperties | undefined = a.color && a.color2 ? { backgroundImage: `linear-gradient(90deg, ${a.color}, ${a.color2})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" } : a.color ? { color: a.color } : undefined;
  return <span className={className} style={style}>{a.name}</span>;
}
function Avatar({ a, className }: { a: Author; className: string }) {
  return a.avatar ? <img src={a.avatar} alt="" className={className} loading="lazy" draggable={false} /> : <span className={className} aria-hidden />;
}

function Row({ m, lead, names }: { m: Message; lead: boolean; names: Names }) {
  if (m.system) {
    return (
      <div className="cv-msg cv-sys">
        <span className="cv-sys-icon" aria-hidden>{m.system.includes("pinned") ? <Pin /> : <CornerUpRight />}</span>
        <p><span>{m.system}</span> <time dateTime={m.at}>{stamp(m.at)}</time></p>
      </div>
    );
  }
  const a = m.author;
  return (
    <div className="cv-msg" data-lead={lead || undefined}>
      {m.reply && (
        <div className="cv-reply">
          <i aria-hidden />
          {m.reply.author ? (
            <>
              <Avatar a={m.reply.author} className="cv-reply-av" />
              <Name a={m.reply.author} className="cv-reply-name" />
              <span className="cv-reply-text">{m.reply.content ? inline(m.reply.content.replace(/\n+/g, " "), names, "rp") : <em>{m.reply.more ? "Click to see attachment" : "Original message was deleted"}</em>}</span>
            </>
          ) : <span className="cv-reply-text"><em>Original message was deleted</em></span>}
        </div>
      )}
      {lead ? <Avatar a={a} className="cv-av" /> : <time className="cv-gutter" dateTime={m.at}>{clock(new Date(m.at))}</time>}
      <div className="cv-body">
        {lead && (
          <div className="cv-top">
            <Name a={a} className="cv-name" />
            {a.roleIcon && (a.roleIcon.url ? <img src={a.roleIcon.url} alt={a.roleIcon.name} title={a.roleIcon.name} className="cv-role-icon" loading="lazy" /> : a.roleIcon.emoji ? <span className="cv-role-icon" title={a.roleIcon.name}>{a.roleIcon.emoji}</span> : null)}
            {a.bot && <span className="cv-app">{a.verified && <svg viewBox="0 0 16 16" aria-hidden><path d="m3 8.4 3 3 7-7.2" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}APP</span>}
            <time dateTime={m.at}>{stamp(m.at)}</time>
          </div>
        )}
        {m.forwarded && <div className="cv-fwd"><CornerUpRight aria-hidden /> Forwarded</div>}
        {m.content && <div className="cv-content"><Text text={m.content} names={names} />{m.edited && <span className="cv-edited">(edited)</span>}</div>}
        {!m.content && m.edited && <span className="cv-edited">(edited)</span>}
        <Files list={m.attachments} />
        {m.stickers.map((s, i) => (s.url ? <img key={i} src={s.url} alt={s.name} title={s.name} className="cv-sticker" loading="lazy" /> : <div key={i} className="cv-file"><span className="cv-file-name">Sticker: {s.name}</span></div>))}
        {m.embeds.map((e, i) => <EmbedCard key={i} e={e} names={names} k={`e${i}`} />)}
        {m.components.length > 0 && <div className="cv-parts">{m.components.map((c, i) => <Part key={i} c={c} names={names} k={`p${i}`} />)}</div>}
        {m.reactions.length > 0 && (
          <div className="cv-reacts">{m.reactions.map((r, i) => <span key={i} className="cv-react"><EmojiMark emoji={r.emoji} px={18} /><b>{r.count}</b></span>)}</div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the channel */

const EVERY = 8_000;
const GROUP_MS = 7 * 60_000;

export function ChannelChat({ guildId, channel, glyph }: { guildId: string; channel: { id: string; name: string }; glyph: ReactNode }) {
  const key = ["channel-messages", guildId, channel.id] as const;
  const live = useQuery({ queryKey: key, queryFn: () => botApi<Page>(`guilds/${guildId}/channels/${channel.id}/messages`), refetchInterval: (q) => (q.state.error ? false : EVERY), retry: false, staleTime: 0 });
  // Older pages, loaded as you scroll up. They belong to this channel only.
  const [older, setOlder] = useState<{ messages: Message[]; names: Names; more: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  // Messages that have scrolled out of the newest page since the channel was opened are kept, so the list never loses its middle.
  const [kept, setKept] = useState<Message[]>([]);
  useEffect(() => { setOlder(null); setKept([]); }, [guildId, channel.id]);
  useEffect(() => {
    const fresh = live.data?.messages;
    if (!fresh) return;
    setKept((had) => {
      const ids = new Set(fresh.map((m) => m.id));
      const first = fresh[0]?.id;
      const still = had.filter((m) => !ids.has(m.id) && (!first || BigInt(m.id) < BigInt(first)));
      return [...still, ...fresh].slice(-400);
    });
  }, [live.data]);

  const names = useMemo<Names>(() => {
    const a = older?.names ?? NO_NAMES;
    const b = live.data?.names ?? NO_NAMES;
    return { users: { ...a.users, ...b.users }, roles: { ...a.roles, ...b.roles }, channels: { ...a.channels, ...b.channels } };
  }, [older, live.data]);
  const messages = useMemo(() => {
    const seen = new Set<string>();
    return [...(older?.messages ?? []), ...kept].filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
  }, [older, kept]);
  const more = older ? older.more : Boolean(live.data?.more);

  // Only this box scrolls (never scrollIntoView: on a phone that slides the whole dashboard).
  const box = useRef<HTMLDivElement | null>(null);
  const pinned = useRef(true);
  const anchor = useRef<number | null>(null);
  const lastId = messages.at(-1)?.id;
  const firstId = messages[0]?.id;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (anchor.current !== null) { el.scrollTop = el.scrollHeight - anchor.current; anchor.current = null; }
    else if (pinned.current) el.scrollTop = el.scrollHeight;
  }, [lastId, firstId, channel.id]);
  // Pictures arriving late push the list: stay at the bottom if that is where the reader was.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const inner = el.firstElementChild;
    if (!inner) return;
    const ro = new ResizeObserver(() => { if (pinned.current) el.scrollTop = el.scrollHeight; });
    ro.observe(inner);
    return () => ro.disconnect();
  }, [channel.id, Boolean(live.data)]);

  const loadOlder = async () => {
    const before = messages[0]?.id;
    if (!before || loading || !more) return;
    setLoading(true);
    try {
      const page = await botApi<Page>(`guilds/${guildId}/channels/${channel.id}/messages?before=${before}`);
      const el = box.current;
      if (el) anchor.current = el.scrollHeight - el.scrollTop;
      setOlder((had) => ({ messages: [...page.messages, ...(had?.messages ?? [])], names: { users: { ...page.names.users, ...had?.names.users }, roles: { ...page.names.roles, ...had?.names.roles }, channels: { ...page.names.channels, ...had?.names.channels } }, more: page.more }));
    } catch {
      /* the button stays, to try again */
    } finally {
      setLoading(false);
    }
  };
  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (el.scrollTop < 160) void loadOlder();
  };

  const open = `https://discord.com/channels/${guildId}/${channel.id}`;
  const refused = live.error instanceof Error ? live.error.message : null;
  let before: Message | null = null;
  return (
    <div className="cv">
      <div ref={box} className="cv-scroll" onScroll={onScroll}>
        <div className="cv-list">
          {refused && !live.data ? (
            <div className="cv-note"><b>Messages can&apos;t be shown</b><p>{refused}</p></div>
          ) : !live.data ? (
            <div className="cv-wait" role="status"><Loader2 aria-hidden /> Loading messages…</div>
          ) : (
            <>
              {more ? (
                <button type="button" className="cv-more" onClick={() => void loadOlder()} disabled={loading}>{loading ? <><Loader2 aria-hidden /> Loading…</> : "Load earlier messages"}</button>
              ) : (
                <div className="cv-start">
                  <span className="cv-start-tile" aria-hidden>{glyph}</span>
                  <h1>Welcome to #{channel.name}!</h1>
                  <p>This is the start of the #{channel.name} channel.</p>
                </div>
              )}
              {messages.map((m) => {
                const d = new Date(m.at);
                const prev = before;
                before = m;
                const newDay = !prev || !sameDay(new Date(prev.at), d);
                const lead = newDay || Boolean(m.system) || Boolean(prev?.system) || Boolean(m.reply) || prev?.author.id !== m.author.id || prev.author.name !== m.author.name || d.getTime() - new Date(prev.at).getTime() > GROUP_MS;
                return (
                  <Fragment key={m.id}>
                    {newDay && <div className="cv-day" role="separator"><span>{dayLine(d)}</span></div>}
                    <Row m={m} lead={lead} names={names} />
                  </Fragment>
                );
              })}
              {messages.length === 0 && !more && <p className="cv-empty">Nothing has been said here yet.</p>}
            </>
          )}
        </div>
      </div>
      {/* Where Discord has its message box: what is written here, rival sends into the channel. */}
      {live.data ? (
        <Composer guildId={guildId} channel={channel} open={open} onSent={(m) => { pinned.current = true; setKept((had) => (had.some((x) => x.id === m.id) ? had : [...had, m])); void live.refetch(); }} />
      ) : (
        <a href={open} target="_blank" rel="noopener noreferrer" className="cv-box">
          <span>Message #{channel.name}</span>
          <b>Open in Discord <ArrowUpRight aria-hidden /></b>
        </a>
      )}
    </div>
  );
}

/**
 * The message box. Enter sends (Shift+Enter for a new line; on a touch screen Enter is a new line and the
 * button sends). What is sent comes from rival, and the line under the box says so. The bot answers with
 * the message as Discord stored it, which is put straight into the list.
 */
function Composer({ guildId, channel, open, onSent }: { guildId: string; channel: { id: string; name: string }; open: string; onSent: (m: Message) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => { setText(""); setProblem(null); }, [channel.id]);
  const grow = () => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  };
  useLayoutEffect(grow, [text]);
  const left = 2000 - text.length;
  const send = async () => {
    const content = text.trim();
    if (!content || busy || content.length > 2000) return;
    setBusy(true);
    setProblem(null);
    try {
      const out = await botApi<{ message: Message }>(`guilds/${guildId}/channels/${channel.id}/messages`, { method: "POST", body: { content } });
      setText("");
      onSent(out.message);
      field.current?.focus();
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "That didn't send. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="cv-compose">
      {problem && <p className="cv-compose-problem" role="alert">{problem}</p>}
      <div className="cv-box cv-box-live">
        <textarea
          ref={field}
          rows={1}
          value={text}
          maxLength={2000}
          placeholder={`Message #${channel.name}`}
          aria-label={`Message #${channel.name}, sent by rival`}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
            if (e.key === "Enter" && !e.shiftKey && !touch && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
          }}
        />
        <button type="button" className="cv-send" aria-label="Send" disabled={busy || !text.trim() || left < 0} onClick={() => void send()}>
          {busy ? <Loader2 aria-hidden className="cv-spin" /> : <SendHorizontal aria-hidden />}
        </button>
      </div>
      <p className="cv-compose-note">
        <span>Sends as rival{left < 200 ? <> · <b data-over={left < 0 || undefined}>{left}</b> left</> : null}</span>
        <a href={open} target="_blank" rel="noopener noreferrer">Open in Discord <ArrowUpRight aria-hidden /></a>
      </p>
    </div>
  );
}
