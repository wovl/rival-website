import { Link, createFileRoute } from "@tanstack/react-router";
import { Fragment, type ReactNode } from "react";
import { getTranscript, type Transcript, type TranscriptMessage } from "@/lib/transcript.functions";
import { defaultAvatar } from "@/lib/site";

// A closed premium ticket (the bot's modules/tickets/transcripts.js). Its opener gets this link in a DM
// when the ticket closes. The link is the only way in, so the page is noindex and links nowhere to others.

export const Route = createFileRoute("/transcripts/$token")({
  loader: ({ params }) => getTranscript({ data: { token: params.token } }),
  head: ({ loaderData }) => {
    const t = loaderData?.state === "ok" ? loaderData.transcript : null;
    const title = t ? `Transcript of ${t.number ? `${t.kind === "modmail" ? "ModMail" : "ticket"} #${t.number}` : `#${t.channel}`} in ${t.guild.name}` : "Ticket transcript";
    const description = t ? `${t.messages.length} message${t.messages.length === 1 ? "" : "s"}${t.closedAt ? `, closed ${day(t.closedAt)}` : ""}.` : "A closed rival ticket.";
    return {
      meta: [
        { title: `${title} · rival` },
        { name: "robots", content: "noindex, nofollow" },
        { name: "description", content: description },
        { property: "og:site_name", content: "rival" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: TranscriptPage,
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Written the same on the server and in the browser (UTC), so the page never changes as it loads. */
function day(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
function clock(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}
const size = (n: number) => (n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`);

/* ---------------------------------------------------------------- Discord's markdown, the small part */

const INLINE = /(<a?:\w{2,32}:\d{17,20}>)|\*\*(.+?)\*\*|__(.+?)__|\*(?!\s)(.+?)\*|(?<!\w)_(?!\s)(.+?)_(?!\w)|~~(.+?)~~|`([^`]+)`|\[([^\]]{1,200})\]\((https:\/\/[^\s)]+)\)|(https:\/\/[^\s<]+[^\s<.,:;"')\]])/g;

function inline(text: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at).replace(/\\([*_~`\\|>#-])/g, "$1"));
    const k = `${key}-${n++}`;
    if (m[1]) {
      const [, anim, name, id] = /^<(a?):(\w+):(\d+)>$/.exec(m[1])!;
      out.push(<img key={k} src={`https://cdn.discordapp.com/emojis/${id}.${anim ? "gif" : "webp"}?size=48`} alt={`:${name}:`} title={`:${name}:`} className="tr-emoji" loading="lazy" />);
    } else if (m[2]) out.push(<strong key={k}>{inline(m[2], k)}</strong>);
    else if (m[3]) out.push(<u key={k}>{inline(m[3], k)}</u>);
    else if (m[4] || m[5]) out.push(<em key={k}>{inline((m[4] ?? m[5])!, k)}</em>);
    else if (m[6]) out.push(<s key={k}>{inline(m[6], k)}</s>);
    else if (m[7]) out.push(<code key={k} className="tr-code">{m[7]}</code>);
    else if (m[8] && m[9]) out.push(<a key={k} href={m[9]} target="_blank" rel="noopener noreferrer nofollow" className="tr-link">{m[8]}</a>);
    else if (m[10]) out.push(<a key={k} href={m[10]} target="_blank" rel="noopener noreferrer nofollow" className="tr-link">{m[10]}</a>);
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last).replace(/\\([*_~`\\|>#-])/g, "$1"));
  return out;
}

function Body({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: ReactNode[] = [];
  let code: string[] | null = null;
  lines.forEach((line, i) => {
    if (line.trim().startsWith("```")) {
      if (code) {
        out.push(<pre key={i} className="tr-pre">{code.join("\n")}</pre>);
        code = null;
      } else code = [];
      return;
    }
    if (code) {
      code.push(line);
      return;
    }
    const h = /^(#{1,3}) (.*)$/.exec(line);
    if (h) out.push(<div key={i} className={`tr-h tr-h${h[1]!.length}`}>{inline(h[2]!, `l${i}`)}</div>);
    else if (line.startsWith("-# ")) out.push(<div key={i} className="tr-sub">{inline(line.slice(3), `l${i}`)}</div>);
    else if (line.startsWith("> ")) out.push(<div key={i} className="tr-quote">{inline(line.slice(2), `l${i}`)}</div>);
    else if (/^\s*[-*] /.test(line)) out.push(<div key={i} className="tr-li">{inline(line.replace(/^\s*[-*] /, ""), `l${i}`)}</div>);
    else if (!line.trim()) out.push(<div key={i} className="h-2" />);
    else out.push(<div key={i}>{inline(line, `l${i}`)}</div>);
  });
  if (code) out.push(<pre key="open" className="tr-pre">{(code as string[]).join("\n")}</pre>);
  return <div className="tr-body">{out}</div>;
}

/* ---------------------------------------------------------------- page */

function TranscriptPage() {
  const result = Route.useLoaderData();
  if (result.state !== "ok") {
    return (
      <main className="g-wrap pt-16 pb-28 sm:pt-24">
        <div className="mx-auto max-w-[560px] text-center">
          <p className="text-[14px] text-[#888d99]">Ticket transcript</p>
          <h1 className="g-h1 mt-3">{result.state === "missing" ? "No transcript here" : "rival can't be reached"}</h1>
          <p className="g-lead mt-4">
            {result.state === "missing"
              ? "The link may be cut short. Open it again from the DM rival sent you."
              : "The transcript is kept by the bot, and it didn't answer just now. Try again in a minute."}
          </p>
          <Link to="/" className="mt-8 inline-flex h-11 items-center rounded-full border border-white/10 px-5 text-[15px] text-[#ececee] hover:bg-white/5">Back to rival</Link>
        </div>
      </main>
    );
  }
  return <Ticket t={result.transcript} />;
}

/** Messages from the same person within seven minutes sit under one name, as in Discord. */
function grouped(messages: TranscriptMessage[]) {
  const groups: TranscriptMessage[][] = [];
  for (const m of messages) {
    const prev = groups[groups.length - 1];
    const lastOf = prev?.[prev.length - 1];
    if (prev && lastOf && lastOf.author.id === m.author.id && Date.parse(m.at) - Date.parse(lastOf.at) < 7 * 60_000 && day(m.at) === day(lastOf.at)) prev.push(m);
    else groups.push([m]);
  }
  return groups;
}

function Ticket({ t }: { t: Transcript }) {
  const groups = grouped(t.messages);
  const people = new Set(t.messages.filter((m) => !m.author.bot).map((m) => m.author.id)).size;
  return (
    <main className="g-wrap pt-10 pb-28 sm:pt-16">
      <div className="mx-auto max-w-[860px]">
        <p className="text-[14px] text-[#888d99]">{t.kind === "modmail" ? "ModMail transcript" : "Ticket transcript"}</p>
        <h1 className="g-h1 mt-3 break-words">{t.number ? `${t.kind === "modmail" ? "ModMail" : "Ticket"} #${t.number}` : `#${t.channel}`}</h1>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-[#9ea3af]">
          <span className="flex items-center gap-2.5 text-[#ececee]">
            {t.guild.icon ? <img src={t.guild.icon} alt="" className="size-6 rounded-full" /> : null}
            {t.guild.name}
          </span>
          <span className="g-mono text-[13px] text-[#888d99]">#{t.channel}</span>
          {t.openedAt ? <span>Opened {day(t.openedAt)}</span> : null}
          {t.closedAt ? <span>Closed {day(t.closedAt)}</span> : null}
          <span>{t.messages.length} message{t.messages.length === 1 ? "" : "s"}{people ? ` from ${people} ${people === 1 ? "person" : "people"}` : ""}</span>
        </div>
        <p className="mt-3 text-[13px] text-[#6f7480]">Times are in UTC. Pictures and files open from Discord, which stops serving them after a while.</p>

        <div className="g-panel mt-8">
          {groups.length === 0 ? <p className="p-6 text-[15px] text-[#888d99]">This ticket had no messages.</p> : null}
          {groups.map((g, gi) => {
            const head = g[0]!;
            const newDay = gi === 0 || day(head.at) !== day(groups[gi - 1]![0]!.at);
            return (
              <Fragment key={head.id}>
                {newDay ? (
                  <div className="tr-day"><span>{day(head.at)}</span></div>
                ) : null}
                <div className="tr-group">
                  <img src={head.author.avatar ?? defaultAvatar(head.author.id)} alt="" className="tr-avatar" loading="lazy" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-[15px] font-medium text-[#ececee]">{head.author.name}</span>
                      {head.author.bot ? <span className="tr-bot">BOT</span> : null}
                      <span className="text-[12px] text-[#6f7480]">{clock(head.at)}</span>
                    </div>
                    {g.map((m) => <Message key={m.id} m={m} />)}
                  </div>
                </div>
              </Fragment>
            );
          })}
        </div>
      </div>
    </main>
  );
}

function Message({ m }: { m: TranscriptMessage }) {
  return (
    <div className="tr-msg" title={`${day(m.at)} ${clock(m.at)} UTC`}>
      {m.content ? <Body text={m.content} /> : null}
      {m.embeds.map((e, i) => (
        <div key={i} className="tr-embed">
          {e.title ? <div className="font-medium text-[#ececee]">{inline(e.title, `e${i}`)}</div> : null}
          {e.description ? <Body text={e.description} /> : null}
        </div>
      ))}
      {m.attachments.length ? (
        <div className="mt-1.5 flex flex-wrap gap-2">
          {m.attachments.map((a, i) =>
            a.image ? (
              <a key={i} href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="block">
                <img src={a.url} alt={a.name} className="tr-image" loading="lazy" />
              </a>
            ) : (
              <a key={i} href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="tr-file">
                <span className="truncate">{a.name}</span>
                <span className="shrink-0 text-[12px] text-[#6f7480]">{size(a.size)}</span>
              </a>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
