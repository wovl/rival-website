import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, CheckCircle2, Link2, Lock, LogIn, MoreHorizontal, Pin, Send, ShieldCheck, Trash2, Unlock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ago, viewerQuery } from "@/components/dx";
import { Avatar, errText, Lightbox, ShotPicker, ThreadTags, useToast } from "@/components/support-ui";
import { DOCS } from "@/data/docs";
import { loginHref } from "@/lib/docs-host.functions";
import { createReply, deletePost, getThread, markAnswer, readNotifications, updateThread, type Reply } from "@/lib/support.functions";

export const Route = createFileRoute("/support/$id")({
  loader: async ({ params, context }) => {
    if (!/^[0-9a-f-]{36}$/i.test(params.id)) throw notFound();
    const data = await context.queryClient.ensureQueryData({ queryKey: ["support", "thread", params.id], queryFn: () => getThread({ data: { id: params.id } }) });
    if (!data) throw notFound();
    return { title: data.thread.title, excerpt: data.thread.excerpt };
  },
  head: ({ loaderData }) => ({ meta: loaderData ? [
    { title: `${loaderData.title} — rival support` },
    { name: "description", content: loaderData.excerpt },
    { property: "og:title", content: loaderData.title },
    { property: "og:description", content: loaderData.excerpt },
  ] : [{ title: "rival support" }] }),
  component: ThreadPage,
  notFoundComponent: () => (
    <div className="max-w-[640px]">
      <h1 className="dx-h1">Question not found</h1>
      <p className="dx-lead">It may have been deleted.</p>
      <Link to="/support" className="dx-btn dx-btn-primary mt-6"><ArrowLeft /> Back to support</Link>
    </div>
  ),
});

function PostActions({ items }: { items: { label: string; icon: typeof Pin; run: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", click);
    return () => document.removeEventListener("mousedown", click);
  }, [open]);
  if (!items.length) return null;
  return (
    <div ref={ref} className="relative ml-auto">
      <button type="button" className="dx-icon-btn !size-8" aria-label="Actions" aria-expanded={open} onClick={() => setOpen(!open)}><MoreHorizontal /></button>
      {open && (
        <div className="dx-pop !min-w-[210px]" role="menu">
          {items.map((it) => (
            <button key={it.label} type="button" className={`dx-pop-item ${it.danger ? "!text-[var(--dx-bad)]" : ""}`} onClick={() => { setOpen(false); it.run(); }}><it.icon /> {it.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function Shots({ urls, open }: { urls: string[]; open: (u: string) => void }) {
  if (!urls.length) return null;
  return <div className="dx-shots">{urls.map((u) => <img key={u} src={u} alt="Screenshot" loading="lazy" onClick={() => open(u)} />)}</div>;
}

function ThreadPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: viewer, isFetched } = useQuery(viewerQuery);
  const { data } = useQuery({ queryKey: ["support", "thread", id], queryFn: () => getThread({ data: { id } }), refetchInterval: 20_000, refetchOnWindowFocus: true });
  const [body, setBody] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);

  // Opening the question clears its notifications.
  useEffect(() => {
    if (!viewer?.unread) return;
    void readNotifications({ data: { threadId: id } }).then(() => qc.invalidateQueries({ queryKey: ["support", "viewer"] }));
  }, [id, viewer?.unread, qc]);
  // Arriving from a notification: scroll to that reply.
  useEffect(() => {
    if (!data || typeof window === "undefined" || !window.location.hash) return;
    const el = document.getElementById(window.location.hash.slice(1));
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); setFresh(el.id); setTimeout(() => setFresh(null), 1800); }
  }, [data]);

  if (!data) return <div className="max-w-[820px]"><div className="dx-skel h-10 w-2/3" /><div className="dx-skel mt-6 h-40" /></div>;
  const { thread: t, replies } = data;
  const own = viewer?.id === t.author_id;
  const staff = Boolean(viewer?.staff);
  const canPick = own || staff;
  const closed = t.status === "closed";
  const answer = replies.find((r) => r.id === t.answer_id);
  const refresh = () => qc.invalidateQueries({ queryKey: ["support"] });
  const act = async (fn: () => Promise<unknown>, done?: string) => {
    try { await fn(); await refresh(); if (done) toast.show(done); } catch (e) { toast.show(errText(e)); }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !body.trim()) return;
    setBusy(true);
    try {
      const r = await createReply({ data: { threadId: id, body, images } });
      setBody(""); setImages([]);
      qc.setQueryData(["support", "thread", id], (old: typeof data | undefined) => old ? { ...old, replies: [...old.replies, r], thread: { ...old.thread, reply_count: old.thread.reply_count + 1 } } : old);
      setFresh(`reply-${r.id}`);
      setTimeout(() => document.getElementById(`reply-${r.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
      setTimeout(() => setFresh(null), 1800);
      void refresh();
    } catch (err) {
      toast.show(errText(err, "Your reply didn't post. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const threadActions = [
    ...(own || staff ? [{ label: closed ? "Reopen question" : "Close question", icon: closed ? Unlock : Lock, run: () => act(() => updateThread({ data: { threadId: id, status: closed ? "open" : "closed" } }), closed ? "Reopened" : "Closed") }] : []),
    ...(staff ? [{ label: t.pinned ? "Unpin" : "Pin to top", icon: Pin, run: () => act(() => updateThread({ data: { threadId: id, pinned: !t.pinned } }), t.pinned ? "Unpinned" : "Pinned") }] : []),
    { label: "Copy link", icon: Link2, run: () => { void navigator.clipboard?.writeText(window.location.href.split("#")[0]!); toast.show("Link copied"); } },
    ...(own || staff ? [{ label: "Delete question", icon: Trash2, danger: true, run: () => { if (confirmDelete("question")) void act(async () => { await deletePost({ data: { threadId: id } }); void navigate({ to: "/support" }); }, "Deleted"); } }] : []),
  ];
  const replyActions = (r: Reply) => [
    ...(canPick ? [{ label: r.id === t.answer_id ? "Unmark answer" : "Mark as answer", icon: CheckCircle2, run: () => act(() => markAnswer({ data: { threadId: id, replyId: r.id === t.answer_id ? null : r.id } }), r.id === t.answer_id ? "Answer removed" : "Marked as the answer") }] : []),
    ...(viewer?.id === r.author_id || staff ? [{ label: "Delete reply", icon: Trash2, danger: true, run: () => { if (confirmDelete("reply")) void act(() => deletePost({ data: { threadId: id, replyId: r.id } }), "Deleted"); } }] : []),
  ];

  return (
    <div className="max-w-[820px]">
      <Link to="/support" className="dx-btn dx-btn-ghost -ml-3 !h-9"><ArrowLeft /> All questions</Link>
      <div className="mt-4"><ThreadTags category={t.category} status={t.status} pinned={t.pinned} /></div>
      <h1 className="dx-h1 !text-[clamp(26px,5vw,36px)]">{t.title}</h1>

      {answer && (
        <a href={`#reply-${answer.id}`} className="dx-callout dx-in" data-tone="ok">
          <CheckCircle2 />
          <span className="min-w-0"><b className="text-[var(--dx-text)]">Answered by {answer.author_name}</b><span className="mt-0.5 block truncate">{answer.body}</span></span>
        </a>
      )}

      <div className="dx-post mt-4">
        <Avatar src={t.author_avatar} name={t.author_name} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[14px]">
            <span className="font-bold text-[var(--dx-text)]">{t.author_name}</span>
            <span className="text-[var(--dx-mute)]">{ago(t.created_at)}</span>
            <PostActions items={threadActions} />
          </div>
          <div className="dx-post-body mt-1.5">{t.body}</div>
          <Shots urls={t.images} open={setZoom} />
          {t.doc_slug && DOCS.some((d) => d.slug === t.doc_slug) && (
            <Link to="/docs/$slug" params={{ slug: t.doc_slug }} className="dx-tag mt-3 !h-7 !px-2.5" data-tone="accent"><BookOpen /> {DOCS.find((d) => d.slug === t.doc_slug)!.title}</Link>
          )}
        </div>
      </div>

      <div className="mt-6 border-t border-[var(--dx-line)] pt-4 text-[13px] font-bold tracking-wide text-[var(--dx-mute)] uppercase">
        {replies.length} {replies.length === 1 ? "reply" : "replies"}
      </div>

      <div>
        {replies.map((r, i) => (
          <div key={r.id} id={`reply-${r.id}`} className="dx-post dx-in scroll-mt-40" style={{ "--i": Math.min(i, 8), ...(fresh === `reply-${r.id}` ? { background: "color-mix(in oklab, var(--dx-accent) 10%, transparent)", borderRadius: 14, transition: "background 1s" } : {}) } as React.CSSProperties} data-answer={r.id === t.answer_id || undefined}>
            <Avatar src={r.author_avatar} name={r.author_name} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[14px]">
                <span className="font-bold text-[var(--dx-text)]">{r.author_name}</span>
                {r.staff && <span className="dx-tag" data-tone="accent"><ShieldCheck /> Staff</span>}
                {r.author_id === t.author_id && <span className="dx-tag">Asker</span>}
                {r.id === t.answer_id && <span className="dx-tag" data-tone="ok"><CheckCircle2 /> Answer</span>}
                <span className="text-[var(--dx-mute)]">{ago(r.created_at)}</span>
                <PostActions items={replyActions(r)} />
              </div>
              <div className="dx-post-body mt-1.5">{r.body}</div>
              <Shots urls={r.images} open={setZoom} />
              {canPick && !t.answer_id && r.author_id !== viewer?.id && (
                <button type="button" className="dx-btn dx-btn-ghost mt-2 -ml-3 !h-8 !text-[13px]" onClick={() => act(() => markAnswer({ data: { threadId: id, replyId: r.id } }), "Marked as the answer")}><CheckCircle2 /> This answered it</button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6">
        {!isFetched ? null : !viewer ? (
          <div className="dx-callout"><LogIn /><div>
            <p>Log in with Discord to reply.</p>
            <a href="#" onClick={(e) => { e.preventDefault(); window.location.href = loginHref(`/support/${id}`); }} className="dx-btn dx-btn-primary mt-3">Log in with Discord</a>
          </div></div>
        ) : closed && !staff ? (
          <div className="dx-callout"><Lock /><p>This question is closed. {own ? "Reopen it from the ⋯ menu if you still need help." : <>Still stuck? <Link to="/support/new" className="dx-link">Ask a new question</Link>.</>}</p></div>
        ) : (
          <form onSubmit={send} className="dx-card p-4">
            <div className="flex gap-3">
              <Avatar src={viewer.avatar} name={viewer.name} size={36} />
              <textarea className="dx-textarea !min-h-[96px]" value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} placeholder={own ? "Add more detail or say what worked" : "Write a reply"}
                onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") void send(e); }} />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pl-12">
              <ShotPicker value={images} onChange={setImages} onError={toast.show} />
              <button type="submit" className="dx-btn dx-btn-primary" disabled={busy || !body.trim()}><Send /> {busy ? "Sending…" : "Reply"}</button>
            </div>
          </form>
        )}
      </div>

      {staff && (
        <div className="dx-card mt-6 p-4">
          <div className="dx-label !mb-2 flex items-center gap-2"><ShieldCheck className="size-4" /> Staff</div>
          <label className="block text-[14px] text-[var(--dx-mute)]">Show the answer on this docs page
            <select className="dx-select mt-2" value={t.doc_slug ?? ""} onChange={(e) => act(() => updateThread({ data: { threadId: id, doc_slug: e.target.value || null } }), "Docs link saved")}>
              <option value="">None</option>
              {DOCS.map((d) => <option key={d.slug} value={d.slug}>{d.group} · {d.title}</option>)}
            </select>
          </label>
        </div>
      )}

      <Lightbox src={zoom} onClose={() => setZoom(null)} />
      {toast.node}
    </div>
  );
}

function confirmDelete(what: string) {
  return typeof window !== "undefined" && window.confirm(`Delete this ${what}? This can't be undone.`);
}

