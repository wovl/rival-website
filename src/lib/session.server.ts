// Signed cookie session for Discord login. Server-only.
import { secret as secret_ } from "@/lib/secrets.server";
export type SessionGuild = { id: string; name: string; icon: string | null; owner: boolean };
/** The server tag someone wears beside their name (Discord's primary_guild): its letters, its badge, and whose it is. */
export type ServerTag = { text: string; badge: string | null; guild: string };
export function tagOf(u: { primary_guild?: { identity_enabled?: boolean | null | undefined; identity_guild_id?: string | null | undefined; tag?: string | null | undefined; badge?: string | null | undefined } | null | undefined }): ServerTag | null {
  const g = u.primary_guild;
  if (!g || g.identity_enabled === false || !g.tag || !g.identity_guild_id || !/^\d{17,20}$/.test(g.identity_guild_id)) return null;
  return { text: String(g.tag).slice(0, 8), badge: g.badge && /^[a-f0-9]{8,64}$/.test(g.badge) ? g.badge : null, guild: g.identity_guild_id };
}
export type Session = {
  /** `flags` (the account's public badge flags) and `premium` (its Nitro type) are stored at login; older logins have neither. */
  user: { id: string; username: string; global_name: string | null; avatar: string | null; flags?: number; premium?: number; tag?: ServerTag | null };
  guilds: SessionGuild[];
  /** When the login was made (ms). Older logins have none. */
  iat?: number;
  exp: number;
};

const enc = new TextEncoder();

function b64url(buf: ArrayBuffer | Uint8Array) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function key() {
  const secret = await secret_("DISCORD_CLIENT_SECRET");
  if (!secret) throw new Error("DISCORD_CLIENT_SECRET is not configured");
  return crypto.subtle.importKey("raw", enc.encode(`session:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

/** Squeeze or unsqueeze bytes (deflate). Both the site's server and Node have CompressionStream. */
async function pipe(bytes: Uint8Array, through: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(through)).arrayBuffer());
}

/**
 * A signed token. Its body is the value as JSON, compressed, and marked with a leading "~" (tokens from
 * before 2026-11-23 have a plain base64 body, which verify() still reads).
 *
 * Compressed because of the login cookie: a browser throws away any cookie over about 4,000 characters
 * without a word, and a login for someone who manages 25 or more servers was bigger than that, so they
 * authorised on Discord, came back, and were still logged out. Compressed it is about a third of the size.
 */
export async function sign(value: unknown) {
  const body = `~${b64url(await pipe(enc.encode(JSON.stringify(value)), new CompressionStream("deflate-raw")))}`;
  const sig = await crypto.subtle.sign("HMAC", await key(), enc.encode(body));
  return `${body}.${b64url(sig)}`;
}

/**
 * The value inside a signed token, or null. Null for anything that is not exactly what sign() made:
 * a missing or changed signature, text that will not decode, no expiry, an expiry in the past, or a
 * login from before SESSION_NOT_BEFORE.
 *
 * SESSION_NOT_BEFORE (site_secrets, a time in ms) is the "log everyone out" switch: set it to now and
 * every login made before that moment stops working, without changing DISCORD_CLIENT_SECRET.
 */
export async function verify<T>(token: string | undefined): Promise<T | null> {
  if (!token || token.length > 16_000) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await key(), fromB64url(sig), enc.encode(body));
    if (!ok) return null;
    // Only unpacked once the signature has been checked, so it is always something sign() packed.
    const bytes = body.startsWith("~") ? await pipe(fromB64url(body.slice(1)), new DecompressionStream("deflate-raw")) : fromB64url(body);
    const v = JSON.parse(new TextDecoder().decode(bytes));
    if (!v || typeof v !== "object" || typeof v.exp !== "number" || v.exp < Date.now()) return null;
    const notBefore = Number(await secret_("SESSION_NOT_BEFORE")) || 0;
    if (notBefore && (typeof v.iat !== "number" || v.iat < notBefore)) return null;
    return v as T;
  } catch {
    return null;
  }
}

/** How many characters of a value go in one cookie, and how many cookies one value may be spread over. */
const PIECE = 3400;
const PIECES = 5;

function oneCookie(request: Request, name: string) {
  const raw = request.headers.get("cookie") ?? "";
  for (const part of raw.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (part.slice(0, i) === name) {
      try { return decodeURIComponent(part.slice(i + 1)); } catch { return undefined; }
    }
  }
  return undefined;
}

/** A cookie's value. One that was too long for a single cookie (longCookie below) is put back together from name, name.1, name.2… */
export function readCookie(request: Request, name: string) {
  let value = oneCookie(request, name);
  if (value === undefined) return undefined;
  for (let i = 1; i < PIECES; i += 1) {
    const more = oneCookie(request, `${name}.${i}`);
    if (!more) break;
    value += more;
  }
  return value;
}

/**
 * Set-Cookie lines for a value that may be too long for one cookie: it is cut into pieces of a size every
 * browser keeps (name, name.1, name.2…), and the pieces not needed are cleared, so a shorter value never
 * picks up the tail of an older, longer one. An empty value clears them all.
 */
export function longCookie(name: string, value: string, maxAge: number, domain?: string) {
  const out: string[] = [];
  for (let i = 0; i < PIECES; i += 1) {
    const piece = value.slice(i * PIECE, (i + 1) * PIECE);
    out.push(cookie(i ? `${name}.${i}` : name, piece, piece ? maxAge : 0, domain));
  }
  return out;
}

export function cookie(name: string, value: string, maxAge: number, domain?: string) {
  return `${name}=${encodeURIComponent(value)}; Path=/;${domain ? ` Domain=${domain};` : ""} HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

/** On rival.cx and its subdomains (docs., support.) the login is shared: the cookie is set for the whole domain. */
export function sharedDomain(request: Request): string | undefined {
  const host = (request.headers.get("x-forwarded-host") ?? new URL(request.url).host).split(":")[0]!.toLowerCase();
  return host === "rival.cx" || host.endsWith(".rival.cx") ? "rival.cx" : undefined;
}

/**
 * Where to go after logging in: a path on this site, or a full https link on rival.cx or one of its
 * subdomains (support.rival.cx sends people back to the question they were on). Anything else: "".
 */
export function safeNext(next: string | null | undefined): string {
  const n = next ?? "";
  if (/^\/[\w\-./?=&#%]*$/.test(n) && !n.startsWith("//")) return n;
  try {
    const u = new URL(n);
    if (u.protocol === "https:" && (u.hostname === "rival.cx" || u.hostname.endsWith(".rival.cx"))) return u.toString();
  } catch { /* not a link */ }
  return "";
}
