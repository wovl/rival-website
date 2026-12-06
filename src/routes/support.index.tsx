import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { LifeBuoy, LogIn, MessageSquare, Plus, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";
import { ago, viewerQuery } from "@/components/dx";
import { Avatar, ThreadTags } from "@/components/support-ui";
import { loginHref } from "@/lib/docs-host.functions";
import { listThreads, SUPPORT_CATEGORIES, type ThreadSummary } from "@/lib/support.functions";

const search = z.object({
  category: z.enum(["question", "bug", "feature", "billing", "other"]).optional().catch(undefined),
  filter: z.enum(["open", "answered", "mine"]).optional().catch(undefined),
  q: z.string().max(80).optional().catch(undefined),
});

export const Route = createFileRoute("/support/")({
  validateSearch: (s) => search.parse(s),
  component: SupportHome,
});

const TITLES = { open: "Unanswered questions", answered: "Answered questions", mine: "My questions" } as const;

function ThreadRow({ t, i }: { t: ThreadSummary; i: number }) {
  return (
    <Link to="/support/$id" params={{ id: t.id }} className="dx-thread dx-in" style={{ "--i": i } as React.CSSProperties}>
      <Avatar src={t.author_avatar} name={t.author_name} size={40} />
      <div className="min-w-0 flex-1">
        <ThreadTags category={t.category} status={t.status} pinned={t.pinned} />
        <div className="mt-1.5 text-[16.5px] leading-snug font-bold text-[var(--dx-text)]">{t.title}</div>
        <p className="mt-1 line-clamp-2 text-[14.5px] leading-relaxed text-[var(--dx-mute)]">{t.excerpt}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--dx-mute)]">
          <span className="font-semibold text-[var(--dx-body)]">{t.author_name}</span>
          <span>{ago(t.created_at)}</span>
          <span className="inline-flex items-center gap-1"><MessageSquare className="size-3.5" /> {t.reply_count} {t.reply_count === 1 ? "reply" : "replies"}</span>
        </div>
      </div>
    </Link>
  );
}

function SupportHome() {
  const s = Route.useSearch();
  const navigate = useNavigate({ from: "/support/" });
  const { data: viewer, isFetched: viewerKnown } = useQuery(viewerQuery);
  const [text, setText] = useState(s.q ?? "");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<ThreadSummary[]>([]);

  // Typing searches after a short pause; the query lives in the address so it can be shared.
  useEffect(() => {
    const t = setTimeout(() => { if ((s.q ?? "") !== text.trim()) void navigate({ search: (p) => ({ ...p, q: text.trim() || undefined }), replace: true }); }, 300);
    return () => clearTimeout(t);
  }, [text, s.q, navigate]);
  useEffect(() => { setPage(0); setRows([]); }, [s.category, s.filter, s.q]);

  const needsLogin = s.filter === "mine" && viewerKnown && !viewer;
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["support", "threads", s.category ?? "all", s.filter ?? "all", s.q ?? "", page],
    queryFn: () => listThreads({ data: { category: s.category ?? "all", filter: s.filter ?? "all", q: s.q ?? "", page } }),
    enabled: !needsLogin && (s.filter !== "mine" || Boolean(viewer)),
    placeholderData: keepPreviousData,
  });
  useEffect(() => {
    if (!data) return;
    setRows((r) => (page === 0 ? data.threads : [...r, ...data.threads.filter((t) => !r.some((x) => x.id === t.id))]));
  }, [data, page]);

  const cat = SUPPORT_CATEGORIES.find((c) => c.id === s.category);
  const title = s.filter ? TITLES[s.filter] : cat ? cat.label : "Support forum";
  return (
    <div className="max-w-[880px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="dx-hero-tile" aria-hidden><LifeBuoy /></span>
          <h1 className="dx-h1 !mt-0">{title}</h1>
          <p className="dx-lead !text-[17px]">{s.filter === "mine" ? "Everything you've asked. You'll get a notification when someone replies." : "Ask the rival team and community, or find a question that's already been answered."}</p>
        </div>
        <Link to="/support/new" className="dx-btn dx-btn-primary"><Plus /> Ask a question</Link>
      </div>

      <label className="dx-search">
        <Search />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search questions" aria-label="Search questions" />
        {text && <button type="button" aria-label="Clear search" onClick={() => setText("")} className="dx-icon-btn"><X /></button>}
      </label>
      <div className="dx-rule" />

      <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4" data-noswipe>
        <Link to="/support" search={{ filter: s.filter, q: s.q }} className="dx-chip" aria-pressed={!s.category}>All</Link>
        {SUPPORT_CATEGORIES.map((c) => (
          <Link key={c.id} to="/support" search={{ category: c.id, filter: s.filter, q: s.q }} className="dx-chip" aria-pressed={s.category === c.id}>{c.label}</Link>
        ))}
      </div>

      <div className="mt-6 flex flex-col gap-3">
        {needsLogin ? (
          <div className="dx-callout"><LogIn /><div><p>Log in with Discord to see your questions.</p>
            <a href="#" onClick={(e) => { e.preventDefault(); window.location.href = loginHref("/support?filter=mine"); }} className="dx-btn dx-btn-primary mt-3">Log in with Discord</a></div></div>
        ) : error ? (
          <div className="dx-callout" data-tone="warn"><Search /><p>{error instanceof Error ? error.message : "The questions didn't load."}</p></div>
        ) : isLoading && !rows.length ? (
          [0, 1, 2, 3].map((i) => <div key={i} className="dx-skel h-[118px]" />)
        ) : rows.length ? (
          <>
            {rows.map((t, i) => <ThreadRow key={t.id} t={t} i={i % 25} />)}
            {data?.more && <button type="button" className="dx-btn mx-auto mt-2" disabled={isFetching} onClick={() => setPage((p) => p + 1)}>{isFetching ? "Loading…" : "Load more"}</button>}
          </>
        ) : (
          <div className="dx-card dx-in px-6 py-12 text-center">
            <MessageSquare className="mx-auto size-9 text-[var(--dx-mute)]" />
            <div className="mt-4 text-[18px] font-bold text-[var(--dx-text)]">{s.q ? `Nothing matches “${s.q}”` : "No questions here yet"}</div>
            <p className="mt-1.5 text-[15px] text-[var(--dx-mute)]">{s.q ? "Try other words, or ask it yourself." : "Be the first to ask."}</p>
            <Link to="/support/new" search={{ title: s.q }} className="dx-btn dx-btn-primary mt-5"><Plus /> Ask a question</Link>
          </div>
        )}
      </div>
    </div>
  );
}
