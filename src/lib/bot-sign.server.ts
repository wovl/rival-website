// Server-only. Signs a request from this website to rival's own API (the bot process), so the bot
// knows it really came from here, for this signed-in person, and was not changed or re-sent on the way.
//
// Two signatures go out, both HMAC-SHA256 with BOT_API_SECRET (DASHBOARD_SHARED_SECRET on the bot):
//   x-bounty-sig2  covers the person, the time, a one-time code, the method, the path with its query,
//                  and a hash of the body. The bot refuses a second request with the same one-time code.
//   x-bounty-sig   the older one, covering only "<user id>.<time>". A bot from before sig2 still needs
//                  it; a current bot ignores it once it has seen a sig2 request.
// The bot's half is dist/modules/dashboard/sitesig.js in the bot's repository. Change both together.

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
}

/**
 * A display name as a header value. Header values must be plain ASCII and a display name often is not
 * (an emoji or another alphabet made the old code throw), so anything else is percent-encoded. The bot
 * decodes it; a plain name reads the same either way.
 */
const headerName = (name: string) => {
  const short = name.slice(0, 64);
  return /^[\x20-\x24\x26-\x7e]*$/.test(short) ? short : encodeURIComponent(short).slice(0, 400);
};

export type BotRequest = {
  /** Discord ID of the signed-in person. */
  user: string;
  /** Their display name, for the bot's audit notes. */
  name: string;
  method: string;
  /** Exactly what the bot will see as the request target: "/api/guilds/1/modules/x?range=7d". */
  target: string;
  /** The body as it will be sent; nothing for GET. */
  body?: ArrayBuffer | Uint8Array | string | null;
};

/** The exact text sig2 signs. One value per line, in this order. */
export const canonical = (r: { user: string; ts: string; nonce: string; method: string; target: string; bodyHash: string }) =>
  ["v2", r.user, r.ts, r.nonce, r.method.toUpperCase(), r.target, r.bodyHash].join("\n");

export async function botHeaders(secret: string, r: BotRequest, now = Date.now()): Promise<Record<string, string>> {
  const ts = String(now);
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const bytes = r.body == null ? new Uint8Array(0) : typeof r.body === "string" ? enc.encode(r.body) : r.body instanceof Uint8Array ? r.body : new Uint8Array(r.body);
  const bodyHash = hex(await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>));
  return {
    "x-bounty": "1",
    "x-bounty-user": r.user,
    "x-bounty-ts": ts,
    "x-bounty-nonce": nonce,
    "x-bounty-sig": await hmacHex(secret, `${r.user}.${ts}`),
    "x-bounty-sig2": await hmacHex(secret, canonical({ user: r.user, ts, nonce, method: r.method, target: r.target, bodyHash })),
    "x-bounty-name": headerName(r.name),
  };
}
