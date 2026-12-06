// Server-only. A small store the published site can always reach (2026-11-23).
//
// The published site's server does not use the database that Claude sessions can see (it is built with
// its own), so what it stored there, the bot's linked address included, could not be seen or mended
// from outside, and a dashboard that said "offline" could not be worked out. So three functions on the
// one database everybody can reach (drizzle/migrations/0005_site_store.sql) are callable with its
// publishable key, and each first checks a proof only this server can make: hex sha256 of
// "site-store:" + BOT_API_SECRET. Without the proof they do nothing.
//
//   storeLinkGet / storeLinkSet   the address the bot linked itself at
//   diag                          a short private note of what went wrong (site_diag), so whoever is
//                                 fixing a fault can read what the live site saw. Addresses, statuses
//                                 and error words only: never a secret, a cookie or anyone's data.
import { secret } from "./secrets.server";

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
const trim = (u: string | undefined) => (u && /^https?:\/\//.test(u) ? u.replace(/\/+$/, "") : undefined);

let proofMemo: { key: string; proof: string } | null = null;
async function proof(): Promise<string | null> {
  const key = await secret("BOT_API_SECRET");
  if (!key) return null;
  if (proofMemo?.key !== key) proofMemo = { key, proof: hex(await crypto.subtle.digest("SHA-256", enc.encode(`site-store:${key}`))) };
  return proofMemo.proof;
}

/**
 * The one database the store lives in, by its public address and publishable key: the same two values
 * that are in .env and in every visitor's browser, so nothing secret. They are written here rather than
 * read from the environment because the published site is built with its own database's values, and the
 * store has to be one place for the preview and the published site alike (and the place the notes can be
 * read from). The environment's own are tried after it.
 */
const STORE_DB = { url: "https://hyskuzxtrxradvnwrjzv.supabase.co", key: "sb_publishable_QywJgsHYsGqcHdSaljWHhQ_IpDzXNMe" };

function publicDb() {
  const built = import.meta.env as Record<string, string | undefined>;
  const pairs = [
    STORE_DB,
    { url: trim(built["VITE_SUPABASE_URL"]), key: built["VITE_SUPABASE_PUBLISHABLE_KEY"] },
    { url: trim(process.env["SUPABASE_URL"]), key: process.env["SUPABASE_PUBLISHABLE_KEY"] },
  ].filter((p): p is { url: string; key: string } => Boolean(p.url && p.key));
  return pairs.filter((p, i) => pairs.findIndex((q) => q.url === p.url) === i);
}

/** The address that answered last, tried first next time. */
let good: string | null = null;
/** When no address answered at all, reads and notes are not tried again until this time, so pages never wait on it. */
let restUntil = 0;

async function rpc<T>(name: string, args: Record<string, unknown>, must = false): Promise<{ ok: true; data: T } | { ok: false; why: string }> {
  const dbs = publicDb();
  const p = await proof();
  if (!p) return { ok: false, why: "no BOT_API_SECRET" };
  if (!must && Date.now() < restUntil) return { ok: false, why: "not answering; trying again shortly" };
  let why = "no answer";
  for (const db of good ? [...dbs.filter((d) => d.url === good), ...dbs.filter((d) => d.url !== good)] : dbs) {
    const headers: Record<string, string> = { apikey: db.key, "content-type": "application/json" };
    if (!db.key.startsWith("sb_")) headers["Authorization"] = `Bearer ${db.key}`;
    try {
      const res = await fetch(`${db.url}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify({ p_proof: p, ...args }), signal: AbortSignal.timeout(3_000) });
      if (res.ok) {
        good = db.url;
        restUntil = 0;
        return { ok: true, data: (await res.json().catch(() => null)) as T };
      }
      why = `${res.status} ${(await res.text().catch(() => "")).slice(0, 160)}`;
    } catch (err) {
      why = err instanceof Error ? err.message.slice(0, 160) : "no answer";
    }
  }
  restUntil = Date.now() + 3 * 60_000;
  return { ok: false, why };
}

/** The bot's linked address: a row, null when there is none, undefined when the store can't be reached. */
export async function storeLinkGet(): Promise<{ url: string; verified: number } | null | undefined> {
  const r = await rpc<{ url: string; verified_at: string }[]>("bot_link_get", {});
  if (!r.ok) { lastStoreError = r.why; return undefined; }
  const row = Array.isArray(r.data) ? r.data[0] : null;
  return row?.url ? { url: row.url, verified: Date.parse(row.verified_at) || 0 } : null;
}

export async function storeLinkSet(url: string): Promise<boolean> {
  const r = await rpc<boolean>("bot_link_set", { p_url: url }, true);
  if (!r.ok) lastStoreError = r.why;
  return r.ok;
}

let lastStoreError: string | null = null;

/** What the bot last said about where it is (its sitelink.js writes it): the addresses to try, and when. */
export async function storeOfferGet(): Promise<{ candidates: string[]; about: Record<string, unknown> | null; at: number } | null> {
  const r = await rpc<{ offer: { candidates?: unknown; about?: unknown }; at: string }[]>("bot_offer_get", {}, true);
  if (!r.ok) { lastStoreError = r.why; return null; }
  const row = Array.isArray(r.data) ? r.data[0] : null;
  if (!row?.offer) return null;
  const candidates = Array.isArray(row.offer.candidates) ? row.offer.candidates.filter((c): c is string => typeof c === "string").slice(0, 4) : [];
  const about = row.offer.about && typeof row.offer.about === "object" ? (row.offer.about as Record<string, unknown>) : null;
  return { candidates, about, at: Date.parse(row.at) || 0 };
}

/** What this server has to work with, in yes/no and addresses. Nothing secret. */
export function storeState() {
  const built = import.meta.env as Record<string, string | undefined>;
  const host = (u: string | undefined) => { try { return u ? new URL(u).host : null; } catch { return "unreadable"; } };
  return {
    serviceKey: Boolean(process.env["SUPABASE_SERVICE_ROLE_KEY"]),
    serverDb: host(process.env["SUPABASE_URL"]),
    builtDb: host(built["VITE_SUPABASE_URL"]),
    storeAnswered: good ? host(good) : null,
    storeError: lastStoreError,
    typedBotUrl: host(/^https?:\/\//.test(process.env["BOT_API_URL"] ?? "") ? process.env["BOT_API_URL"] : process.env["BOT_API_URL"] ? `http://${process.env["BOT_API_URL"]}` : undefined),
  };
}

const said = new Map<string, number>();
/**
 * Leaves a private note of a fault. At most one of each kind per half minute from each server instance,
 * never throws, never waits more than four seconds.
 */
export async function diag(kind: string, detail: Record<string, unknown>, everyMs = 30_000): Promise<void> {
  const now = Date.now();
  if (now - (said.get(kind) ?? 0) < everyMs) return;
  said.set(kind, now);
  try {
    await rpc<boolean>("site_diag_add", { p_kind: kind.slice(0, 40), p_detail: { ...detail, env: storeState() } });
  } catch { /* a note that can't be left changes nothing */ }
}

/** An error in a few plain words: its name, message and the code underneath, when there is one. */
export function errorWords(err: unknown): string {
  if (!(err instanceof Error)) return String(err).slice(0, 200);
  const cause = (err as { cause?: { code?: string; message?: string } }).cause;
  return [err.name, err.message, cause?.code, cause?.message].filter(Boolean).join(": ").slice(0, 240);
}
