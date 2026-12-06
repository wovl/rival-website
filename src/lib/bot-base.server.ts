// Server-only. Where rival's own API (the bot process) is: the one place every caller asks.
//
// Two sources, newest first:
//   1. The address the bot told the site itself (src/routes/api/public/bot-link.ts), kept once the site
//      has reached the bot there: in the private `bot_link` table, read with the service role and, for
//      the published site (whose server does not get through with the service role), through the store
//      in site-store.server.ts. The bot does this on every start and every few minutes, so moving host
//      or getting a new IP needs nothing typed anywhere.
//   2. BOT_API_URL (site_secrets, then the environment), typed in by hand.
//
// Cloudflare Workers, which run this site, can't fetch a bare IP address ("http://78.154.103.35:11982"
// fails before it leaves Cloudflare). A host like that is rewritten to sslip.io, a public name that
// points at the same IP ("78-154-103-35.sslip.io"), so an address typed the old way still works. Custom
// ports are fine for a server that isn't behind Cloudflare.
import { secret } from "./secrets.server";
import { diag, errorWords, storeLinkGet, storeLinkSet, storeOfferGet } from "./site-store.server";

const LINK_FRESH_MS = 3 * 86_400_000;
let linked: { at: number; url: string | null; verified: number; from: "table" | "store" | null } | null = null;

function rest() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) return null;
  const headers: Record<string, string> = { apikey: key, "content-type": "application/json" };
  if (!key.startsWith("sb_")) headers["Authorization"] = `Bearer ${key}`;
  return { base: `${url.replace(/\/+$/, "")}/rest/v1/bot_link`, headers };
}

/** "78.154.103.35:11982", "http://78.154.103.35:11982/" → "http://78-154-103-35.sslip.io:11982". Null if it isn't an address. */
export function normalizeBotUrl(raw: string | null | undefined): string | null {
  let text = String(raw ?? "").trim();
  if (!text) return null;
  if (!/^https?:\/\//i.test(text)) text = `http://${text}`;
  let u: URL;
  try { u = new URL(text); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(u.hostname);
  if (v4 && v4.slice(1).every((n) => Number(n) <= 255)) u.hostname = `${v4.slice(1).join("-")}.sslip.io`;
  return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, "")}`;
}

/**
 * The address the bot linked itself at, read at most once a minute. Two places are asked: the bot_link
 * table with the service role, and the store the published site can always reach (site-store.server.ts).
 * The newer of the two wins.
 */
async function linkedUrl(): Promise<string | null> {
  if (linked && Date.now() - linked.at < 60_000) return linked.verified && Date.now() - linked.verified < LINK_FRESH_MS ? linked.url : null;
  const r = rest();
  const fromTable = async () => {
    if (!r) return null;
    try {
      const res = await fetch(`${r.base}?id=eq.1&select=url,verified_at`, { headers: r.headers, signal: AbortSignal.timeout(4_000) });
      if (!res.ok) return null;
      const [row] = (await res.json()) as { url: string; verified_at: string }[];
      return row ? { url: row.url, verified: Date.parse(row.verified_at) || 0 } : null;
    } catch { return null; }
  };
  const [table, store] = await Promise.all([fromTable(), storeLinkGet().catch(() => undefined)]);
  const best = table && (!store || table.verified >= store.verified) ? { ...table, from: "table" as const } : store ? { ...store, from: "store" as const } : null;
  const url = best ? normalizeBotUrl(best.url) : null;
  const verified = best?.verified ?? 0;
  // An address this instance was handed moments ago (see saveLinkedUrl) is not thrown away for an older one.
  if (linked?.url && linked.verified > verified) { linked = { ...linked, at: Date.now() }; return linked.url; }
  linked = { at: Date.now(), url, verified, from: best?.from ?? null };
  return verified && Date.now() - verified < LINK_FRESH_MS ? url : null;
}

/** Where the address in use came from: for the link check, never shown with the address itself. */
export async function botBaseSource(): Promise<"table" | "store" | "typed" | null> {
  if (await linkedUrl()) return linked?.from ?? "store";
  return normalizeBotUrl(await secret("BOT_API_URL")) ? "typed" : null;
}

/**
 * Saves the address the bot linked itself at (after the site reached it there): in the table when the
 * service role works, and in the store the published site can always reach. Says which took it. This
 * instance uses the address from now on either way.
 */
export async function saveLinkedUrl(url: string): Promise<{ table: boolean; store: boolean }> {
  linked = { at: Date.now(), url, verified: Date.now(), from: linked?.from ?? null };
  const r = rest();
  const toTable = async () => {
    if (!r) return false;
    const res = await fetch(`${r.base}?on_conflict=id`, {
      method: "POST",
      headers: { ...r.headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ id: 1, url, verified_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(4_000),
    }).catch(() => null);
    if (res?.ok) return true;
    console.error("[bot-link] could not save the address in bot_link:", res ? `${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}` : "no answer");
    // No bot_link table on this database (its migration hasn't run): keep it as BOT_API_URL in
    // site_secrets instead, which botBase() falls back to.
    if (res?.status !== 404) return false;
    const fallback = await fetch(`${r.base.replace(/\/bot_link$/, "/site_secrets")}?on_conflict=name`, {
      method: "POST",
      headers: { ...r.headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ name: "BOT_API_URL", value: url }),
      signal: AbortSignal.timeout(4_000),
    }).catch(() => null);
    return Boolean(fallback?.ok);
  };
  const [table, store] = await Promise.all([toTable(), storeLinkSet(url).catch(() => false)]);
  linked = { at: Date.now(), url, verified: Date.now(), from: table ? "table" : store ? "store" : null };
  return { table, store };
}

/** Forgets what was read, so the next call asks again: for when the address in use stopped answering. */
export function forgetLink() {
  if (linked && Date.now() - linked.at > 5_000) linked = null;
}

/** Where to call the bot, without a trailing slash, or undefined when nobody has said. */
export async function botBase(): Promise<string | undefined> {
  const fromBot = await linkedUrl();
  if (fromBot) return fromBot;
  return normalizeBotUrl(await secret("BOT_API_URL")) ?? (await tryOffer()) ?? undefined;
}

/** Not this machine, not a private network: the bot is on the public internet. */
function publicHost(url: string) {
  const host = new URL(url).hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  const ip = /^(\d+)-(\d+)-(\d+)-(\d+)\.(sslip|nip)\.io$/.exec(host)?.slice(1).map(Number) ?? /^(\d+)\.(\d+)\.(\d+)\.(\d+)(\.(sslip|nip)\.io)?$/.exec(host)?.slice(1, 5).map(Number);
  if (!ip) return true;
  const [a, b] = ip as [number, number];
  return !(a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127));
}

let offerTried = 0;
/**
 * When the bot can't be reached where the site thought it was: reads what the bot last wrote about where
 * it is (bot_offer, its sitelink.js), tries each address the way every request will and keeps the first
 * that answers. The bot can't tell the site through /api/public/bot-link any more, because rival.cx's
 * Cloudflare bot challenge stops a script from a server, so this is how a move or a new port is picked
 * up. At most once every 30 seconds per server instance; returns the new address, or null.
 */
export async function tryOffer(): Promise<string | null> {
  if (Date.now() - offerTried < 30_000) return null;
  offerTried = Date.now();
  const offer = await storeOfferGet().catch(() => null);
  if (!offer?.candidates.length) {
    await diag("offer-none", { note: offer ? "the bot wrote no addresses" : "nothing from the bot yet" });
    return null;
  }
  const tried: { url: string; error: string }[] = [];
  for (const candidate of offer.candidates) {
    const url = normalizeBotUrl(candidate);
    if (!url || candidate.length > 200 || !publicHost(url)) { tried.push({ url: candidate.slice(0, 200), error: "not a public address" }); continue; }
    if (url === linked?.url && linked.verified > offer.at) continue;
    try {
      const res = await fetch(`${url}/api/public/health`, { signal: AbortSignal.timeout(5_000) });
      if (!res.ok) { tried.push({ url, error: `answered ${res.status}` }); continue; }
      const kept = await saveLinkedUrl(url);
      await diag("offer-ok", { url, kept, tried, about: offer.about, offeredAt: new Date(offer.at).toISOString() }, 0);
      return url;
    } catch (err) {
      tried.push({ url, error: errorWords(err).slice(0, 160) });
    }
  }
  await diag("offer-unreachable", { tried, about: offer.about, offeredAt: new Date(offer.at).toISOString() });
  return null;
}
