// Server-only. Agent keys for rival.cx's public API (hesis, 2026-11-27, after an Auth.md scan: "Build real agent
// keys"). Anyone can get one with POST /agent/auth (anonymous registration, no account); it is sent as
// `Authorization: Bearer <key>` to /api/public/stats and /api/public/health, where it raises the per-minute limit.
// A key opens nothing private: those endpoints are public without one.
//
// Keys are stateless: `bty_<id>_<expiry>_<signature>`, signed with HMAC-SHA256. Nothing is stored, so they work the
// same on every server instance and on both of the site's databases. The signing key is AGENT_KEY_SECRET (site_secrets
// or the environment), else one derived from DISCORD_CLIENT_SECRET for this purpose only. To revoke every key, set
// AGENT_KEYS_NOT_BEFORE (a time in ms) in site_secrets: keys issued before it stop working. Single keys cannot be
// revoked; they expire after KEY_DAYS.
import { secret } from "@/lib/secrets.server";
import { allow, visitor } from "@/lib/security.server";

export const KEY_DAYS = 90;
/** Requests a minute to /api/public/*, per address without a key and per key with one. */
export const LIMIT_ANON = 30;
export const LIMIT_KEY = 300;
/** New keys an hour per address. */
export const REGISTER_PER_HOUR = 5;

const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

let cached: { raw: string; key: CryptoKey } | null = null;
async function hmacKey(): Promise<CryptoKey | null> {
  const own = await secret("AGENT_KEY_SECRET");
  const base = own || (await secret("DISCORD_CLIENT_SECRET"));
  if (!base) return null;
  const raw = own ? own : `agent-key:${base}`;
  if (cached?.raw === raw) return cached.key;
  const key = await crypto.subtle.importKey("raw", enc.encode(raw), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  cached = { raw, key };
  return key;
}

async function signature(body: string): Promise<string | null> {
  const key = await hmacKey();
  if (!key) return null;
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(body))).slice(0, 32);
}

/** Constant-time comparison of two short strings. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** A new key, or null when the site has no signing secret. */
export async function issueKey(): Promise<{ key: string; id: string; issuedAt: number; expiresAt: number } | null> {
  const id = b64url(crypto.getRandomValues(new Uint8Array(12)).buffer).replace(/[-_]/g, "x");
  const issuedAt = Date.now();
  const expiresAt = issuedAt + KEY_DAYS * 86_400_000;
  // The issue time is in the key too, so AGENT_KEYS_NOT_BEFORE can turn off everything issued before it.
  const body = `bty_${id}_${issuedAt.toString(36)}_${expiresAt.toString(36)}`;
  const sig = await signature(body);
  return sig ? { key: `${body}_${sig}`, id, issuedAt, expiresAt } : null;
}

/** The key's id when it is genuine, unexpired and not revoked; otherwise null. */
export async function checkKey(key: string): Promise<string | null> {
  const m = /^bty_([A-Za-z0-9]{16})_([0-9a-z]{1,12})_([0-9a-z]{1,12})_([A-Za-z0-9_-]{32})$/.exec(key);
  if (!m) return null;
  const [, id, iat36, exp36, sig] = m;
  const want = await signature(`bty_${id}_${iat36}_${exp36}`);
  if (!want || !same(want, sig!)) return null;
  const iat = parseInt(iat36!, 36), exp = parseInt(exp36!, 36);
  if (!(exp > Date.now())) return null;
  const notBefore = Number(await secret("AGENT_KEYS_NOT_BEFORE")) || 0;
  if (notBefore && iat < notBefore) return null;
  return id!;
}

/**
 * The per-minute limit for one request to /api/public/*. Returns a Response to send instead (401 for a key that is not
 * valid, 429 when over the limit), or null to go ahead. Counted in each server instance's memory, so the limits are
 * approximate across instances.
 */
export async function apiGate(request: Request): Promise<Response | null> {
  const auth = request.headers.get("authorization") ?? "";
  const cors = { "access-control-allow-origin": "*" };
  if (/^bearer\s+/i.test(auth)) {
    const id = await checkKey(auth.replace(/^bearer\s+/i, "").trim());
    if (!id) {
      return Response.json(
        { ok: false, error: "That agent key is not valid or has expired. Get a new one with POST https://rival.cx/agent/auth, or send no key." },
        { status: 401, headers: { ...cors, "www-authenticate": 'Bearer realm="rival.cx", error="invalid_token"' } },
      );
    }
    if (!allow(`agent-key:${id}`, LIMIT_KEY, 60_000)) return tooMany(LIMIT_KEY, "this key");
    return null;
  }
  if (!allow(`agent-anon:${visitor(request)}`, LIMIT_ANON, 60_000)) return tooMany(LIMIT_ANON, "requests without a key");
  return null;
}

function tooMany(limit: number, who: string) {
  return Response.json(
    { ok: false, error: `Over ${limit} a minute for ${who}. Wait a minute${limit === LIMIT_ANON ? `, or get an agent key (POST https://rival.cx/agent/auth) for ${LIMIT_KEY} a minute` : ""}.` },
    { status: 429, headers: { "access-control-allow-origin": "*", "retry-after": "60" } },
  );
}

/** Whether this address may get another key now. */
export const mayRegister = (request: Request) => allow(`agent-register:${visitor(request)}`, REGISTER_PER_HOUR, 3_600_000);
