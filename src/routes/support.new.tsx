import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Info, LogIn, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";
import { viewerQuery } from "@/components/dx";
import { CATEGORY_META, errText, ShotPicker, useToast } from "@/components/support-ui";
import { DOCS } from "@/data/docs";
import { loginHref } from "@/lib/docs-host.functions";
import { createThread, listThreads, SUPPORT_CATEGORIES, type SupportCategory } from "@/lib/support.functions";

export const Route = createFileRoute("/support/new")({
  validateSearch: (s) => z.object({
    title: z.string().max(140).optional().catch(undefined),
    doc: z.string().max(80).optional().catch(undefined),
    category: z.enum(["question", "bug", "feature", "billing", "other"]).optional().catch(undefined),
  }).parse(s),
  head: () => ({ meta: [{ title: "Ask a question — rival support" }] }),
  component: NewQuestion,
});

const DRAFT = "dx-support-draft";

function NewQuestion() {
  const s = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { data: viewer, isFetched } = useQuery(viewerQuery);
  const [category, setCategory] = useState<SupportCategory>(s.category ?? "question");
  const [title, setTitle] = useState(s.title ?? "");
  const [body, setBody] = useState("");
  const [doc, setDoc] = useState<string>(s.doc && DOCS.some((d) => d.slug === s.doc) ? s.doc : "");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [debounced, setDebounced] = useState(title);

  // Keep a draft in this browser so a login round-trip or a closed tab doesn't lose it.
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT) ?? "null") as { title?: string; body?: string; category?: SupportCategory } | null;
      if (d) { if (!s.title && d.title) setTitle(d.title); if (d.body) setBody(d.body); if (!s.category && d.category) setCategory(d.category); }
    } catch { /* nothing saved */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const t = setTimeout(() => { try { localStorage.setItem(DRAFT, JSON.stringify({ title, body, category })); } catch { /* storage blocked */ } }, 400);
    return () => clearTimeout(t);
  }, [title, body, category]);
  useEffect(() => { const t = setTimeout(() => setDebounced(title.trim()), 450); return () => clearTimeout(t); }, [title]);

  // Questions that already have an answer and look like this one.
  const { data: similar } = useQuery({
    queryKey: ["support", "similar", debounced],
    queryFn: () => listThreads({ data: { q: debounced.split(/\s+/).slice(0, 4).join(" "), filter: "answered", category: "all", page: 0 } }),
    enabled: debounced.length >= 6,
    staleTime: 60_000,
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const { id } = await createThread({ data: { title, body, category, doc_slug: doc || null, images } });
      try { localStorage.removeItem(DRAFT); } catch { /* storage blocked */ }
      void qc.invalidateQueries({ queryKey: ["support"] });
      void navigate({ to: "/support/$id", params: { id } });
    } catch (err) {
      toast.show(errText(err, "That didn't post. Try again."));
      setBusy(false);
    }
  };

  if (isFetched && !viewer) {
    return (
      <div className="max-w-[640px]">
        <div className="dx-eyebrow">Support</div>
        <h1 className="dx-h1">Ask a question</h1>
        <div className="dx-callout !mt-8"><LogIn /><div>
          <p>Log in with Discord to post. It's the same login as the rival dashboard, so the team can see who's asking and you'll get a notification when someone replies.</p>
          <a href="#" onClick={(e) => { e.preventDefault(); window.location.href = loginHref(`/support/new${title ? `?title=${encodeURIComponent(title)}` : ""}`); }} className="dx-btn dx-btn-primary mt-4">Log in with Discord</a>
        </div></div>
        <p className="mt-6 text-[15px] text-[var(--dx-mute)]">Or <Link to="/docs" className="dx-link">search the docs</Link> and <Link to="/docs/answers" className="dx-link">community answers</Link> first.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="max-w-[760px]">
      <div className="dx-eyebrow">Support</div>
      <h1 className="dx-h1">Ask a question</h1>
      <p className="dx-lead !text-[17px]">Say what you were trying to do and what happened. Screenshots help a lot.</p>

      <fieldset className="mt-8">
        <legend className="dx-label">Type</legend>
        <div className="flex flex-wrap gap-2">
          {SUPPORT_CATEGORIES.map((c) => {
            const Icon = CATEGORY_META[c.id].icon;
            return <button key={c.id} type="button" className="dx-chip" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}><Icon className="size-4" /> {c.label}</button>;
          })}
        </div>
      </fieldset>

      <label className="mt-6 block">
        <span className="dx-label">Title</span>
        <input className="dx-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} placeholder={SUPPORT_CATEGORIES.find((c) => c.id === category)?.hint ?? "Your question"} required minLength={4} />
      </label>

      {similar?.threads.length ? (
        <div className="dx-callout dx-in" data-tone="ok">
          <CheckCircle2 />
          <div className="min-w-0">
            <p className="font-semibold text-[var(--dx-text)]">These might already answer it</p>
            <ul className="mt-1.5 space-y-1">
              {similar.threads.slice(0, 4).map((t) => <li key={t.id} className="truncate"><Link to="/support/$id" params={{ id: t.id }} className="dx-link !font-medium">{t.title}</Link></li>)}
            </ul>
          </div>
        </div>
      ) : null}

      <label className="mt-6 block">
        <span className="dx-label">Details</span>
        <textarea className="dx-textarea" value={body} onChange={(e) => setBody(e.target.value)} maxLength={6000} rows={8} required
          placeholder={category === "bug" ? "What did you run, what did you expect, and what happened instead? Include the server and command if you can." : "Give as much detail as you can."} />
        <span className="mt-1 block text-right text-[12px] text-[var(--dx-mute)]">{body.length}/6000</span>
      </label>

      <div className="mt-4">
        <span className="dx-label">Screenshots</span>
        <ShotPicker value={images} onChange={setImages} onError={toast.show} />
        <p className="mt-2 text-[13px] text-[var(--dx-mute)]">Up to 4 images, 4 MB each. You can paste them too.</p>
      </div>

      <label className="mt-6 block">
        <span className="dx-label">Related docs page (optional)</span>
        <select className="dx-select" value={doc} onChange={(e) => setDoc(e.target.value)}>
          <option value="">None</option>
          {DOCS.map((d) => <option key={d.slug} value={d.slug}>{d.group} · {d.title}</option>)}
        </select>
      </label>

      <div className="dx-callout"><Info /><p>Questions are public. Don't post tokens, passwords or anything private. Once someone answers, you can mark the reply that solved it, and it may be added to the docs.</p></div>

      <div className="mt-6 flex items-center justify-end gap-2">
        <Link to="/support" className="dx-btn dx-btn-ghost">Cancel</Link>
        <button type="submit" className="dx-btn dx-btn-primary" disabled={busy || title.trim().length < 4 || !body.trim()}><Send /> {busy ? "Posting…" : "Post question"}</button>
      </div>
      {toast.node}
    </form>
  );
}
