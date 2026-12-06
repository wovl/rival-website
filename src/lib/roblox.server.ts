// Server-only. Roblox verification on rival.cx/verify (the bot's modules/roverify keeps the links).
//
// Roblox's own sign-in (OAuth 2.0 with PKCE, scopes openid and profile) needs an OAuth app that hesis registers
// in Roblox's Creator Dashboard, with https://rival.cx/api/public/roblox/callback as its redirect address.
// Its ID and secret are ROBLOX_CLIENT_ID and ROBLOX_CLIENT_SECRET in site_secrets or the environment (he
// enters them himself; they are never written into the repo). Until both are set, the page offers the
// profile-code way only, which the bot checks by reading the Roblox profile.
import type { Session } from "./session.server";

export const AUTHORIZE = "https://apis.roblox.com/oauth/v1/authorize";
export const TOKEN = "https://apis.roblox.com/oauth/v1/token";
export const USERINFO = "https://apis.roblox.com/oauth/v1/userinfo";

export async function robloxApp() {
  const { secret } = await import("./secrets.server");
  const [id, key] = await Promise.all([secret("ROBLOX_CLIENT_ID"), secret("ROBLOX_CLIENT_SECRET")]);
  return id && key ? { id: id.trim(), secret: key.trim() } : null;
}

export async function sessionOf(request: Request) {
  const { readCookie, verify } = await import("./session.server");
  return verify<Session>(readCookie(request, "session"));
}

/** A request to the bot's /api/roblox/… signed for this person (bot-sign.server.ts). Null when the bot can't be reached. */
export async function botRoblox(user: { id: string; username: string }, method: "GET" | "POST" | "PUT", path: string, body?: unknown) {
  const [{ botBase }, { secret }, { botHeaders }] = await Promise.all([import("./bot-base.server"), import("./secrets.server"), import("./bot-sign.server")]);
  const [base, key] = await Promise.all([botBase(), secret("BOT_API_SECRET")]);
  if (!base || !key) return null;
  const to = new URL(base.replace(/\/+$/, "") + "/api/roblox/" + path);
  const text = body === undefined ? undefined : JSON.stringify(body);
  const res = await fetch(to, {
    method,
    headers: { ...(text ? { "content-type": "application/json" } : {}), ...(await botHeaders(key, { user: user.id, name: user.username, method, target: to.pathname + to.search, body: text ?? null })) },
    ...(text ? { body: text } : {}),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res) return null;
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { ok: res.ok, status: res.status, data };
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const randomToken = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
export async function challengeOf(verifier: string) {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}
