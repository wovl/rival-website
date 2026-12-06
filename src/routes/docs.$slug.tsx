import { botLook } from "@/lib/bot-looks";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Copy, FileText, Info, LifeBuoy, TriangleAlert } from "lucide-react";
import { DOC_ICONS } from "@/data/doc-icons";
import { AnswerRow } from "@/components/doc-answers";
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { DOCS, type Block } from "@/data/docs";
import { slugify } from "@/components/g";
import { getDocAnswers } from "@/lib/support.functions";

export const Route = createFileRoute("/docs/$slug")({
  loader: ({ params }) => {
    // The Terms and the Privacy Policy have their own pages (src/components/legal.tsx); old links land there.
    if (params.slug === "terms") throw redirect({ to: "/terms" });
    if (params.slug === "privacy") throw redirect({ to: "/privacy" });
    const i = DOCS.findIndex((d) => d.slug === params.slug);
    if (i < 0) throw notFound();
    return { i };
  },
  head: ({ loaderData }) => {
    const d = loaderData ? DOCS[loaderData.i] : null;
    const title = d ? `${d.title} — rival docs` : "Docs — rival";
    return {
      meta: [
        { title },
        { name: "description", content: d?.blurb ?? "rival documentation" },
        { property: "og:title", content: title },
        { property: "og:description", content: d?.blurb ?? "rival documentation" },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: DocPage,
});

function inline(s: string): ReactNode {
  return s.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) =>
    part.startsWith("`") ? <code key={i} className="dx-code">{part.slice(1, -1)}</code>
      : part.startsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong>
        : <Fragment key={i}>{part}</Fragment>,
  );
}

/** Folding rows, each its own bordered row with a small triangle that turns when it opens (after bleed's docs). */
function Accordion({ items }: { items: [string, string][] }) {
  const [open, setOpen] = useState<number[]>([]);
  const flip = (i: number) => setOpen((now) => (now.includes(i) ? now.filter((x) => x !== i) : [...now, i]));
  return (
    <div className="dk-fold-list">
      {items.map(([q, a], i) => (
        <div key={q} className="dk-fold" data-open={open.includes(i) || undefined}>
          <button type="button" aria-expanded={open.includes(i)} onClick={() => flip(i)}><i aria-hidden className="dk-tri" />{q}</button>
          <div className="dk-fold-body"><div><p>{inline(a)}</p></div></div>
        </div>
      ))}
    </div>
  );
}

/** A code box: a "Syntax" tab on its header and a copy button, the code in one line that scrolls sideways. */
function CodeBox({ code }: { code: string }) {
  const [done, setDone] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 1400); }, () => undefined);
  };
  return (
    <div className="dk-code">
      <div className="dk-code-head">
        <span className="dk-code-tab">{/\n/.test(code) ? "Example" : "Syntax"}</span>
        <button type="button" className="dk-code-copy" aria-label={done ? "Copied" : "Copy"} onClick={copy}>{done ? <Check aria-hidden /> : <Copy aria-hidden />}</button>
      </div>
      <pre data-noswipe>{code}</pre>
    </div>
  );
}

function render(b: Block, k: number) {
  switch (b.t) {
    case "p": return <p key={k} className="dx-prose">{inline(b.v)}</p>;
    case "h": return <h2 key={k} id={slugify(b.v)} className="dx-h2">{b.v}</h2>;
    case "ul": return <ul key={k} className="dx-prose">{b.v.map((x, i) => <li key={i}>{inline(x)}</li>)}</ul>;
    case "ol": return <ol key={k} className="dx-prose">{b.v.map((x, i) => <li key={i}>{inline(x)}</li>)}</ol>;
    case "code": return <CodeBox key={k} code={b.v} />;
    case "qa": return <Accordion key={k} items={b.v} />;
    case "tip":
      return (
        <div key={k} className="dx-callout" data-tone={b.tone === "warn" ? "warn" : undefined}>
          {b.tone === "warn" ? <TriangleAlert /> : <Info />}<p>{inline(b.v)}</p>
        </div>
      );
    case "table":
      return (
        <div key={k} className="dx-card mt-5 overflow-x-auto">
          <table className="dx-table">
            <thead><tr>{b.head.map((h) => <th key={h}>{inline(h)}</th>)}</tr></thead>
            <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    case "cards":
      return (
        <div key={k} className="mt-5 grid gap-3 sm:grid-cols-2">
          {b.v.map(([t, x], i) => (
            <div key={t} className="dx-card dx-in p-5" style={{ "--i": i } as React.CSSProperties}>
              <div className="dx-card-title">{t}</div><p className="dx-card-text">{inline(x)}</p>
            </div>
          ))}
        </div>
      );
    case "stats":
      return (
        <div key={k} className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {b.v.map(([n, l]) => (
            <div key={l} className="dx-card p-4"><div className="text-[26px] font-extrabold text-[var(--dx-text)]">{n}</div><div className="mt-1 text-[13.5px] text-[var(--dx-mute)]">{l}</div></div>
          ))}
        </div>
      );
    case "chat":
      return (
        <div key={k} className="mt-5 space-y-4 rounded-2xl bg-[#313338] p-4 font-discord text-[15px] text-[#dbdee1]">
          <div className="flex gap-3"><img src="/images/pfp-hesis.jpg" alt="" className="size-10 rounded-full object-cover" /><div><div className="font-semibold text-white">hesis</div><code className="rounded bg-[#2b2d31] px-1.5 py-0.5 text-[13px]">{b.cmd}</code></div></div>
          <div className="flex gap-3"><img src={botLook(Number(k) || 0).face} alt="" className="size-10 rounded-full object-cover" /><div className="min-w-0 flex-1"><div className="font-semibold"><span style={botLook(Number(k) || 0).name}>rival</span> <span className="ml-1 rounded bg-[#5865f2] px-1 text-[10px] text-white">✓ APP</span></div>
            <div className="mt-1.5 rounded-lg border-l-4 border-[#1e1f22] bg-[#2b2d31] p-3">{b.title && <div className="font-semibold text-white">{b.title}</div>}<p className="text-[#b5bac1]">{inline(b.reply.replace(/\*\*/g, ""))}</p></div></div></div>
        </div>
      );
  }
}

const GUIDES = [
  { slug: "getting-started", title: "Getting started", text: "Add rival and have it running in under a minute." },
  { slug: "how-bounty-works", title: "How rival works", text: "Events, the command router, modules, and how the dashboard talks to the bot." },
  { slug: "security", title: "Security setup", text: "Configure antinuke and moderation so your server is protected." },
  { slug: "tickets", title: "Server configuration", text: "Tickets, VoiceMaster, welcome messages and levels in minutes." },
  { slug: "dashboard", title: "Dashboard", text: "Manage everything from the web without typing a command." },
  { slug: "premium", title: "Premium", text: "What Premium adds, and how to put it on a server." },
] as const;

/** "Guides": a note on slash commands, then one card per guide with its icon, name and a line (after bleed's docs). */
function Introduction() {
  const guides = GUIDES.filter((g) => DOCS.some((d) => d.slug === g.slug));
  return (
    <>
      <h2 className="dx-h2">Guides</h2>
      <div className="dx-callout"><Info /><p>The quickest way in is a slash command: type <code className="dx-code">/</code> in any channel and pick rival's icon, and you'll see every command with a line on what it does.</p></div>
      <div className="dk-guides">
        {guides.map((g) => {
          const Icon = DOC_ICONS[g.slug] ?? FileText;
          return (
            <Link key={g.slug} to="/docs/$slug" params={{ slug: g.slug }} className="dk-guide">
              <Icon aria-hidden /><b>{g.title}</b><p>{g.text}</p>
            </Link>
          );
        })}
      </div>
    </>
  );
}

/** Answered support questions that staff linked to this page. */
function PageAnswers({ slug }: { slug: string }) {
  const { data } = useQuery({ queryKey: ["support", "doc-answers", slug], queryFn: () => getDocAnswers({ data: { slug, limit: 6 } }), staleTime: 60_000 });
  return (
    <section className="mt-16" aria-label="Answered questions">
      <h2 className="dx-h2 !mt-0">Answered questions</h2>
      {data?.length ? (
        <div className="dx-card mt-5 overflow-hidden">
          {data.map((a) => <AnswerRow key={a.id} a={a} />)}
        </div>
      ) : null}
      <div className="dx-callout" data-tone="ok">
        <LifeBuoy />
        <p>Still stuck? <Link to="/support/new" search={{ doc: slug }} className="dx-link">Ask on the support forum</Link>. Answers to common questions are added here.</p>
      </div>
    </section>
  );
}

function Toc({ sections }: { sections: { id: string; title: string }[] }) {
  const [on, setOn] = useState<string | null>(null);
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => Boolean(e));
    const io = new IntersectionObserver((es) => {
      const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setOn(vis.target.id);
    }, { rootMargin: "-120px 0px -65% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [sections]);
  if (sections.length < 2) return null;
  return (
    <nav className="dx-toc hidden xl:block" aria-label="On this page">
      <div className="mb-3 text-[13px] font-bold tracking-wide text-[var(--dx-text)] uppercase">On this page</div>
      {sections.map((s) => <a key={s.id} href={`#${s.id}`} data-on={on === s.id || undefined}>{s.title}</a>)}
    </nav>
  );
}

function DocPage() {
  const { i } = Route.useLoaderData();
  const d = DOCS[i]!;
  const prev = DOCS[i - 1];
  const next = DOCS[i + 1];
  const sections = useMemo(() => d.body.filter((b): b is Extract<Block, { t: "h" }> => b.t === "h").map((b) => b.v).filter((v, n, all) => all.indexOf(v) === n).map((title) => ({ id: slugify(title), title })), [d]);
  return (
    <div className="flex gap-12">
      <article key={d.slug} className="dx-article min-w-0 flex-1">
        <div className="dx-eyebrow">{d.group}</div>
        <h1 className="dx-h1">{d.title}</h1>
        <p className="dx-lead">{d.blurb}</p>
        <div className="mt-8">
          {d.slug === "introduction" && <Introduction />}
          {d.body.map(render)}
        </div>
        <PageAnswers slug={d.slug} />
        <nav aria-label="More docs" className="dk-pager">
          {prev ? <Link to="/docs/$slug" params={{ slug: prev.slug }}><ChevronLeft aria-hidden />{prev.title}</Link> : <span />}
          {next && <Link to="/docs/$slug" params={{ slug: next.slug }} className="dk-pager-next">{next.title}<ChevronRight aria-hidden /></Link>}
        </nav>
      </article>
      <Toc key={d.slug} sections={sections} />
    </div>
  );
}
