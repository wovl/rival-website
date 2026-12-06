import { createFileRoute } from "@tanstack/react-router";
import { normalizeBotUrl, saveLinkedUrl } from "@/lib/bot-base.server";
import { diag, errorWords, storeState } from "@/lib/site-store.server";
import { secret } from "@/lib/secrets.server";
import { allow } from "@/lib/security.server";

/**
 * The bot telling the site where it is (the bot's modules/dashboard/sitelink.js), on every start and
 * every half hour after.
 *
 * POST { candidates: string[], ts: number, nonce: string }, with x-bounty-link: hex HMAC-SHA256 of
 * "link\n<ts>\n<nonce>\n<candidates joined by spaces>" keyed with BOT_API_SECRET (the bot's
 * DASHBOARD_SHARED_SECRET). Like the Stripe webhook, the signature is the check here, not where the
 * request came from: only the bot has the key. The site then tries each address the way every dashboard
 * request will (from this server, to /api/public/health) and keeps the first that answers, so a saved
 * address is always one the site has reached. The answer says what went wrong in words the bot can log.
 *
 * GET says, without any address in it, whether a link is set up, where the address came from (the bot's
 * own link through the table or the store, or typed in), whether the bot answers there and, if not, the
 * error in words: for checking from a browser. Faults are also noted privately (diag in
 * site-store.server.ts), so they can be read without anyone opening a console.
 */
const enc = new TextEncoder();
const seen = new Map<string, number>();
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
async function hmacHex(key: string, message: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(message)));
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
const answer = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
/** Not this machine, not a private network: the bot is on the public internet. */
function publicHost(url: string) {
  const host = new URL(url).hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  const ip = /^(\d+)-(\d+)-(\d+)-(\d+)\.(sslip|nip)\.io$/.exec(host)?.slice(1).map(Number) ?? /^(\d+)\.(\d+)\.(\d+)\.(\d+)(\.(sslip|nip)\.io)?$/.exec(host)?.slice(1, 5).map(Number);
  if (!ip) return true;
  const [a, b] = ip as [number, number];
  return !(a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127));
}

export const Route = createFileRoute("/api/public/bot-link")({
  server: {
    handlers: {
      GET: async () => {
        if (!allow("bot-link-check", 60, 60_000)) return answer(429, { ok: false, reason: "too-many" });
        const [manual, key] = await Promise.all([secret("BOT_API_URL"), secret("BOT_API_SECRET")]);
        const { botBase, botBaseSource } = await import("@/lib/bot-base.server");
        const base = await botBase();
        const from = await botBaseSource();
        let reachable: boolean | null = null;
        let why: string | null = null;
        if (base) {
          try {
            const res = await fetch(`${base}/api/public/health`, { signal: AbortSignal.timeout(6_000) });
            reachable = res.ok;
            if (!res.ok) why = `answered ${res.status}`;
          } catch (err) {
            reachable = false;
            why = errorWords(err);
          }
        }
        const state = storeState();
        if (reachable === false) await diag("link-check", { base, from, why });
        // No address in the answer: where the address came from, and whether each place to keep it works.
        return answer(200, { addressKnown: Boolean(base), from, typedIn: Boolean(manual), secretSet: Boolean(key), reachable, why: reachable === false ? why?.replace(/https?:\/\/\S+/g, "(address)") : null, table: state.serviceKey, store: state.storeAnswered ? true : state.storeError ? false : null, storeWhy: state.storeError });
      },
      POST: async ({ request }) => {
        if (!allow("bot-link", 30, 60_000)) return answer(429, { ok: false, reason: "too-many", message: "Too many link requests; try again in a minute." });
        const key = await secret("BOT_API_SECRET");
        if (!key) return answer(503, { ok: false, reason: "secret-missing", message: "BOT_API_SECRET is not set on the website. Set it to the same value as DASHBOARD_SHARED_SECRET in the bot's .env." });
        const raw = await request.text();
        if (raw.length > 4000) return answer(413, { ok: false, reason: "too-large" });
        let body: { candidates?: unknown; ts?: unknown; nonce?: unknown; about?: unknown };
        try { body = JSON.parse(raw); } catch { return answer(400, { ok: false, reason: "bad-body" }); }
        const ts = Number(body.ts);
        const nonce = String(body.nonce ?? "");
        const candidates = Array.isArray(body.candidates) ? body.candidates.map(String).slice(0, 4) : [];
        // What the bot says about itself (its port, its version): unsigned, so only ever written down, never acted on.
        const about = body.about && typeof body.about === "object" && JSON.stringify(body.about).length <= 600 ? body.about : null;
        if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 5 * 60_000 || !/^[A-Za-z0-9_-]{16,64}$/.test(nonce) || !candidates.length)
          return answer(400, { ok: false, reason: "bad-body", message: "The request was stale or incomplete. Is the bot's clock right?" });
        const sig = request.headers.get("x-bounty-link") ?? "";
        const want = await hmacHex(key, `link\n${ts}\n${nonce}\n${candidates.join(" ")}`);
        if (!/^[0-9a-f]{64}$/.test(sig) || !same(sig, want)) await diag("link-bad-signature", { candidates, about, host: new URL(request.url).host });
        if (!/^[0-9a-f]{64}$/.test(sig) || !same(sig, want))
          return answer(401, { ok: false, reason: "bad-signature", message: "The website's BOT_API_SECRET is not the same as the bot's DASHBOARD_SHARED_SECRET." });
        if (seen.has(nonce)) return answer(409, { ok: false, reason: "replayed" });
        seen.set(nonce, Date.now());
        if (seen.size > 500) for (const [n, at] of seen) if (Date.now() - at > 10 * 60_000) seen.delete(n);

        const tried: { url: string; error: string }[] = [];
        for (const candidate of candidates) {
          const url = normalizeBotUrl(candidate);
          if (!url || candidate.length > 200 || !publicHost(url)) { tried.push({ url: candidate.slice(0, 200), error: "not a public address" }); continue; }
          try {
            const res = await fetch(`${url}/api/public/health`, { signal: AbortSignal.timeout(7_000) });
            if (!res.ok) { tried.push({ url, error: `answered ${res.status}` }); continue; }
            const kept = await saveLinkedUrl(url);
            const saved = kept.table || kept.store;
            await diag(saved ? "link-ok" : "link-unsaved", { url, kept, tried, about, host: new URL(request.url).host }, 0);
            return answer(200, { ok: true, url, saved, message: saved ? "Linked: the dashboard talks to the bot at this address." : "Reached the bot, but the address could not be kept, so only part of the website knows it. It will be sent again in a few minutes." });
          } catch (err) {
            tried.push({ url, error: errorWords(err).slice(0, 160) });
          }
        }
        await diag("link-unreachable", { candidates, tried, about, host: new URL(request.url).host }, 0);
        return answer(200, { ok: false, reason: "unreachable", tried, message: "The website could not reach the bot at any of these addresses. Check the bot's port is open (the one the host shows) and that the bot's API is running." });
      },
    },
  },
});
