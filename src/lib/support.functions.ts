// Support forum (support.rival.cx): questions, replies, accepted answers and reply notifications.
// Everything goes through these server functions with the service role; the tables have RLS on and no
// public access. Posting needs the signed Discord session cookie (the same login as the dashboard).
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

export const SUPPORT_CATEGORIES = [
  { id: "question", label: "Question", hint: "How do I…?" },
  { id: "bug", label: "Bug report", hint: "Something isn't working" },
  { id: "feature", label: "Feature request", hint: "Something rival should do" },
  { id: "billing", label: "Premium & billing", hint: "Payments, Premium servers" },
  { id: "other", label: "Other", hint: "Anything else" },
] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number]["id"];
export type ThreadStatus = "open" | "answered" | "closed";

export type SupportUser = { id: string; name: string; avatar: string | null; staff: boolean };
export type ThreadSummary = {
  id: string; title: string; excerpt: string; category: SupportCategory; status: ThreadStatus; pinned: boolean;
  author_id: string; author_name: string; author_avatar: string | null; reply_count: number;
  doc_slug: string | null; created_at: string; last_activity_at: string;
};
export type Reply = {
  id: string; thread_id: string; author_id: string; author_name: string; author_avatar: string | null;
  staff: boolean; body: string; images: string[]; created_at: string;
};
export type Thread = ThreadSummary & { body: string; images: string[]; answer_id: string | null };
export type SupportNotification = {
  id: string; thread_id: string; reply_id: string | null; kind: "reply" | "answer" | "status";
  actor_name: string; actor_avatar: string | null; excerpt: string; created_at: string; read_at: string | null;
  thread_title: string;
};
export type DocAnswer = { id: string; title: string; question: string; answer: string; answered_by: string; created_at: string };

// ---------------------------------------------------------------- helpers (server only)

// The generated Supabase types don't know these tables yet, so they are reached untyped here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any; storage: { from: (bucket: string) => any } };
async function db(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as Db;
}

const avatarUrl = (id: string, avatar: string | null) =>
  avatar ? `https://cdn.discordapp.com/avatars/${id}/${avatar}.${avatar.startsWith("a_") ? "gif" : "png"}?size=128` : null;

let staffCache: { at: number; ids: Set<string> } | null = null;
async function staffIds(): Promise<Set<string>> {
  if (staffCache && Date.now() - staffCache.at < 5 * 60_000) return staffCache.ids;
  const { secret } = await import("./secrets.server");
  const raw = (await secret("SUPPORT_STAFF_IDS")) ?? "";
  const ids = new Set(raw.split(/[\s,]+/).filter((x) => /^\d{17,20}$/.test(x)));
  staffCache = { at: Date.now(), ids };
  return ids;
}
/**
 * The signed-in person, or null. Staff are the Discord IDs in SUPPORT_STAFF_IDS (site_secrets) and
 * nobody else. Not a username: one can be changed and then taken by someone else, who would get the
 * staff buttons with it. Not the team list in team.ts either: that list is for show.
 */
async function viewer(): Promise<SupportUser | null> {
  const { readCookie, verify } = await import("./session.server");
  const s = await verify<import("./session.server").Session>(readCookie(getRequest(), "session"));
  if (!s) return null;
  const u = s.user;
  const staff = (await staffIds()).has(u.id);
  return { id: u.id, name: u.global_name || u.username, avatar: avatarUrl(u.id, u.avatar), staff };
}
async function mustViewer() {
  const v = await viewer();
  if (!v) throw new Error("Log in with Discord to do that.");
  return v;
}
function fail(error: unknown, what: string): never {
  console.error(`[support] ${what}`, error);
  throw new Error(`Couldn't ${what}. Please try again.`);
}
const excerpt = (s: string, n = 180) => {
  const flat = s.replace(/```[\s\S]*?```/g, " [code] ").replace(/\s+/g, " ").trim();
  return flat.length > n ? `${flat.slice(0, n - 1)}…` : flat;
};
const SUMMARY_COLS = "id, title, body, category, status, pinned, author_id, author_name, author_avatar, reply_count, doc_slug, created_at, last_activity_at";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toSummary = (r: any): ThreadSummary => ({ ...r, excerpt: excerpt(r.body ?? ""), body: undefined });

/** Simple per-person flood guard: at most `max` rows in `table` from this author in the last `ms`. */
async function slowDown(table: string, authorId: string, max: number, ms: number) {
  const since = new Date(Date.now() - ms).toISOString();
  const { count } = await (await db()).from(table).select("id", { count: "exact", head: true }).eq("author_id", authorId).gte("created_at", since);
  if ((count ?? 0) >= max) throw new Error("You're posting quickly. Give it a minute and try again.");
}

const imageList = z.array(z.string().url().max(400).refine((u) => u.startsWith("https://") && u.includes("/storage/v1/object/public/support-uploads/"), "Upload images through the form.")).max(4).default([]);
/**
 * The real check on attached screenshots, done on the server: each one must be a file this site stored
 * for the person posting. A link to a picture anywhere else would let a post load whatever it likes in
 * every reader's browser.
 */
async function ownImages(urls: string[], authorId: string) {
  if (!urls.length) return;
  const { ownUpload } = await import("./security.server");
  if (!urls.every((u) => ownUpload(u, authorId))) throw new Error("Upload images through the form.");
}
const docSlug = z.string().regex(/^[a-z0-9-]{1,80}$/, "That isn't a docs page.");

// ---------------------------------------------------------------- reading

/** Who is looking, and how many notifications they haven't read. */
export const getSupportViewer = createServerFn({ method: "GET" }).handler(async (): Promise<(SupportUser & { unread: number }) | null> => {
  const v = await viewer();
  if (!v) return null;
  const { count } = await (await db()).from("support_notifications").select("id", { count: "exact", head: true }).eq("user_id", v.id).is("read_at", null);
  return { ...v, unread: count ?? 0 };
});

export const listThreads = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({
    category: z.enum(["all", "question", "bug", "feature", "billing", "other"]).default("all"),
    filter: z.enum(["all", "open", "answered", "mine"]).default("all"),
    q: z.string().max(80).default(""),
    page: z.number().int().min(0).max(50).default(0),
  }).parse(d ?? {}))
  .handler(async ({ data }): Promise<{ threads: ThreadSummary[]; more: boolean }> => {
    const size = 25;
    if (data.q.trim()) {
      // Searching reads every question's text, so one visitor gets a sensible number of searches a minute.
      const { slowDown: brake, visitor } = await import("./security.server");
      brake(`search:${visitor(getRequest())}`, 40, 60_000);
    }
    let query = (await db()).from("support_threads").select(SUMMARY_COLS)
      .order("pinned", { ascending: false }).order("last_activity_at", { ascending: false })
      .range(data.page * size, data.page * size + size);
    if (data.category !== "all") query = query.eq("category", data.category);
    if (data.filter === "open") query = query.eq("status", "open");
    if (data.filter === "answered") query = query.eq("status", "answered");
    if (data.filter === "mine") {
      const v = await mustViewer();
      query = query.eq("author_id", v.id);
    }
    // Only letters, digits and a little punctuation reach the filter: nothing that means something to it.
    const q = data.q.replace(/[^\p{L}\p{N}\s'!?@#+-]/gu, " ").replace(/\s+/g, " ").trim();
    if (q) query = query.or(`title.ilike.%${q}%,body.ilike.%${q}%`);
    const { data: rows, error } = await query;
    if (error) fail(error, "load the questions");
    return { threads: (rows as unknown[]).slice(0, size).map(toSummary), more: (rows as unknown[]).length > size };
  });

export const getThread = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ thread: Thread; replies: Reply[] } | null> => {
    const sb = await db();
    const [{ data: t, error }, { data: replies, error: e2 }] = await Promise.all([
      sb.from("support_threads").select(`${SUMMARY_COLS}, images, answer_id`).eq("id", data.id).maybeSingle(),
      sb.from("support_replies").select("id, thread_id, author_id, author_name, author_avatar, staff, body, images, created_at").eq("thread_id", data.id).order("created_at", { ascending: true }).limit(300),
    ]);
    if (error || e2) fail(error ?? e2, "load this question");
    if (!t) return null;
    return { thread: { ...toSummary(t), body: t.body, images: t.images ?? [], answer_id: t.answer_id }, replies: (replies ?? []) as Reply[] };
  });

/** Answered questions, for the docs: one doc page's (by slug), or the newest across all of them. */
export const getDocAnswers = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: docSlug.optional(), limit: z.number().int().min(1).max(60).default(8) }).parse(d ?? {}))
  .handler(async ({ data }): Promise<DocAnswer[]> => {
    const sb = await db();
    let q = sb.from("support_threads").select("id, title, body, answer_id, last_activity_at").eq("status", "answered").not("answer_id", "is", null)
      .order("last_activity_at", { ascending: false }).limit(data.limit);
    if (data.slug) q = q.eq("doc_slug", data.slug);
    const { data: threads, error } = await q;
    if (error) { console.error("[support] doc answers", error); return []; }
    const ids = (threads ?? []).map((t: { answer_id: string }) => t.answer_id);
    if (!ids.length) return [];
    const { data: answers } = await sb.from("support_replies").select("id, body, author_name").in("id", ids);
    const byId = new Map((answers ?? []).map((a: { id: string; body: string; author_name: string }) => [a.id, a]));
    return (threads ?? []).flatMap((t: { id: string; title: string; body: string; answer_id: string; last_activity_at: string }) => {
      const a = byId.get(t.answer_id) as { body: string; author_name: string } | undefined;
      return a ? [{ id: t.id, title: t.title, question: excerpt(t.body, 280), answer: a.body, answered_by: a.author_name, created_at: t.last_activity_at }] : [];
    });
  });

export const listNotifications = createServerFn({ method: "GET" }).handler(async (): Promise<SupportNotification[]> => {
  const v = await viewer();
  if (!v) return [];
  const sb = await db();
  const { data, error } = await sb.from("support_notifications").select("id, thread_id, reply_id, kind, actor_name, actor_avatar, excerpt, created_at, read_at")
    .eq("user_id", v.id).order("created_at", { ascending: false }).limit(40);
  if (error) fail(error, "load notifications");
  const ids = [...new Set((data ?? []).map((n: { thread_id: string }) => n.thread_id))];
  const { data: ts } = ids.length ? await sb.from("support_threads").select("id, title").in("id", ids) : { data: [] };
  const titles = new Map((ts ?? []).map((t: { id: string; title: string }) => [t.id, t.title]));
  return (data ?? []).map((n: SupportNotification) => ({ ...n, thread_title: (titles.get(n.thread_id) as string) ?? "A question" }));
});

// ---------------------------------------------------------------- writing

export const createThread = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    title: z.string().trim().min(4, "Give the question a title (4+ characters).").max(140),
    body: z.string().trim().min(1, "Describe the problem or question.").max(6000),
    category: z.enum(["question", "bug", "feature", "billing", "other"]),
    doc_slug: docSlug.nullable().default(null),
    images: imageList,
  }).parse(d))
  .handler(async ({ data }): Promise<{ id: string }> => {
    const v = await mustViewer();
    await ownImages(data.images, v.id);
    await slowDown("support_threads", v.id, 4, 10 * 60_000);
    const { data: row, error } = await (await db()).from("support_threads").insert({
      author_id: v.id, author_name: v.name, author_avatar: v.avatar,
      title: data.title, body: data.body, category: data.category, doc_slug: data.doc_slug, images: data.images,
    }).select("id").single();
    if (error) fail(error, "post your question");
    return { id: row.id };
  });

export const createReply = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ threadId: z.string().uuid(), body: z.string().trim().min(1, "Write a reply first.").max(4000), images: imageList }).parse(d))
  .handler(async ({ data }): Promise<Reply> => {
    const v = await mustViewer();
    await ownImages(data.images, v.id);
    await slowDown("support_replies", v.id, 10, 5 * 60_000);
    const sb = await db();
    const { data: t } = await sb.from("support_threads").select("id, author_id, status, reply_count").eq("id", data.threadId).maybeSingle();
    if (!t) throw new Error("That question was deleted.");
    if (t.status === "closed" && !v.staff) throw new Error("This question is closed.");
    const { data: reply, error } = await sb.from("support_replies").insert({
      thread_id: t.id, author_id: v.id, author_name: v.name, author_avatar: v.avatar, staff: v.staff, body: data.body, images: data.images,
    }).select("id, thread_id, author_id, author_name, author_avatar, staff, body, images, created_at").single();
    if (error) fail(error, "post your reply");
    await sb.from("support_threads").update({ reply_count: (t.reply_count ?? 0) + 1, last_activity_at: new Date().toISOString() }).eq("id", t.id);

    // Tell the asker and everyone else who has replied, except whoever just wrote.
    const { data: others } = await sb.from("support_replies").select("author_id").eq("thread_id", t.id).limit(300);
    const notify = new Set<string>([t.author_id, ...(others ?? []).map((o: { author_id: string }) => o.author_id)]);
    notify.delete(v.id);
    if (notify.size) {
      await sb.from("support_notifications").insert([...notify].map((user_id) => ({
        user_id, thread_id: t.id, reply_id: reply.id, kind: "reply", actor_name: v.name, actor_avatar: v.avatar, excerpt: excerpt(data.body, 160),
      })));
    }
    return reply as Reply;
  });

/** Pick (or clear) the reply that answers the question. The asker or staff. */
export const markAnswer = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ threadId: z.string().uuid(), replyId: z.string().uuid().nullable() }).parse(d))
  .handler(async ({ data }) => {
    const v = await mustViewer();
    const sb = await db();
    const { data: t } = await sb.from("support_threads").select("id, author_id").eq("id", data.threadId).maybeSingle();
    if (!t) throw new Error("That question was deleted.");
    if (t.author_id !== v.id && !v.staff) throw new Error("Only the person who asked (or staff) can pick the answer.");
    let answerAuthor: string | null = null;
    if (data.replyId) {
      const { data: r } = await sb.from("support_replies").select("id, author_id, body").eq("id", data.replyId).eq("thread_id", t.id).maybeSingle();
      if (!r) throw new Error("That reply is gone.");
      answerAuthor = r.author_id;
    }
    const { error } = await sb.from("support_threads").update({ answer_id: data.replyId, status: data.replyId ? "answered" : "open" }).eq("id", t.id);
    if (error) fail(error, "save the answer");
    if (answerAuthor && answerAuthor !== v.id) {
      await sb.from("support_notifications").insert({ user_id: answerAuthor, thread_id: t.id, reply_id: data.replyId, kind: "answer", actor_name: v.name, actor_avatar: v.avatar, excerpt: "marked your reply as the answer" });
    }
    return { ok: true };
  });

/** Close/reopen (asker or staff), pin and link to a docs page (staff). */
export const updateThread = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    threadId: z.string().uuid(),
    status: z.enum(["open", "closed"]).optional(),
    pinned: z.boolean().optional(),
    doc_slug: docSlug.nullable().optional(),
  }).parse(d))
  .handler(async ({ data }) => {
    const v = await mustViewer();
    const sb = await db();
    const { data: t } = await sb.from("support_threads").select("id, author_id, answer_id").eq("id", data.threadId).maybeSingle();
    if (!t) throw new Error("That question was deleted.");
    const own = t.author_id === v.id;
    if (!own && !v.staff) throw new Error("You can't change this question.");
    if ((data.pinned !== undefined || data.doc_slug !== undefined) && !v.staff) throw new Error("Only staff can do that.");
    const patch: Record<string, unknown> = {};
    if (data.status) patch["status"] = data.status === "open" ? (t.answer_id ? "answered" : "open") : "closed";
    if (data.pinned !== undefined) patch["pinned"] = data.pinned;
    if (data.doc_slug !== undefined) patch["doc_slug"] = data.doc_slug;
    const { error } = await sb.from("support_threads").update(patch).eq("id", t.id);
    if (error) fail(error, "update the question");
    if (data.status && !own) {
      await sb.from("support_notifications").insert({ user_id: t.author_id, thread_id: t.id, kind: "status", actor_name: v.name, actor_avatar: v.avatar, excerpt: data.status === "closed" ? "closed your question" : "reopened your question" });
    }
    return { ok: true };
  });

export const deletePost = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ threadId: z.string().uuid(), replyId: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data }) => {
    const v = await mustViewer();
    const sb = await db();
    if (data.replyId) {
      const { data: r } = await sb.from("support_replies").select("id, author_id").eq("id", data.replyId).maybeSingle();
      if (!r) return { ok: true };
      if (r.author_id !== v.id && !v.staff) throw new Error("You can't delete that reply.");
      await sb.from("support_replies").delete().eq("id", r.id);
      const { data: t } = await sb.from("support_threads").select("reply_count, answer_id").eq("id", data.threadId).maybeSingle();
      if (t) await sb.from("support_threads").update({
        reply_count: Math.max(0, (t.reply_count ?? 1) - 1),
        ...(t.answer_id === r.id ? { answer_id: null, status: "open" } : {}),
      }).eq("id", data.threadId);
      return { ok: true };
    }
    const { data: t } = await sb.from("support_threads").select("id, author_id").eq("id", data.threadId).maybeSingle();
    if (!t) return { ok: true };
    if (t.author_id !== v.id && !v.staff) throw new Error("You can't delete that question.");
    await sb.from("support_threads").delete().eq("id", t.id);
    return { ok: true };
  });

export const readNotifications = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ ids: z.array(z.string().uuid()).max(100).optional(), threadId: z.string().uuid().optional() }).parse(d ?? {}))
  .handler(async ({ data }) => {
    const v = await viewer();
    if (!v) return { ok: true };
    let q = (await db()).from("support_notifications").update({ read_at: new Date().toISOString() }).eq("user_id", v.id).is("read_at", null);
    if (data.ids?.length) q = q.in("id", data.ids);
    if (data.threadId) q = q.eq("thread_id", data.threadId);
    await q;
    return { ok: true };
  });

/** A screenshot for a question or reply: up to 4 MB, PNG/JPEG/GIF/WebP. Returns its public link. */
export const uploadSupportImage = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    type: z.enum(["image/png", "image/jpeg", "image/gif", "image/webp"]),
    data: z.string().max(5_600_000).regex(/^[A-Za-z0-9+/]*={0,2}$/, "That image couldn't be read."),
  }).parse(d))
  .handler(async ({ data }): Promise<{ url: string }> => {
    const v = await mustViewer();
    const { slowDown: brake, sniffImage } = await import("./security.server");
    brake(`upload:${v.id}`, 12, 10 * 60_000);
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(atob(data.data), (c) => c.charCodeAt(0)); } catch { throw new Error("That image couldn't be read."); }
    if (bytes.byteLength > 4 * 1024 * 1024) throw new Error("Images can be up to 4 MB.");
    // The file is stored as what its own first bytes say it is, never as what the upload claims.
    const type = sniffImage(bytes);
    if (!type) throw new Error("Only PNG, JPEG, GIF and WebP images can be attached.");
    const bucket = (await db()).storage.from("support-uploads");
    // The limit that holds everywhere: how many files this person has stored in the last ten minutes.
    const { data: recent } = await bucket.list(v.id, { limit: 40, sortBy: { column: "created_at", order: "desc" } });
    const since = Date.now() - 10 * 60_000;
    if (((recent ?? []) as { created_at?: string }[]).filter((f) => f.created_at && Date.parse(f.created_at) > since).length >= 12)
      throw new Error("You're uploading quickly. Give it a few minutes and try again.");
    const ext = type === "image/jpeg" ? "jpg" : type.split("/")[1];
    const path = `${v.id}/${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const { error } = await bucket.upload(path, bytes, { contentType: type, upsert: false });
    if (error) fail(error, "upload that image");
    return { url: bucket.getPublicUrl(path).data.publicUrl as string };
  });
