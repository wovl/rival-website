// Server-only. The "are you human" check in front of the site: Cloudflare Turnstile.
//
// It is on only when both TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are set (site_secrets, or the
// environment): removing either one turns it off within five minutes (the secrets cache). Someone who
// passes gets a signed cookie for a day, shared across bounty.rest and its subdomains, and is not asked
// again until it runs out.
//
// What it is: a brake on scripts and scrapers loading the pages. What it is not: the thing that protects
// anything. Every server function and API route still does its own checks (login, permissions, limits).
import { secret } from "@/lib/secrets.server";
import { visitor } from "@/lib/security.server";
import { cookie, readCookie, sharedDomain, sign, verify } from "@/lib/session.server";

const COOKIE = "human";
const DAY = 24 * 60 * 60;

const hostOf = (request: Request) => (request.headers.get("x-forwarded-host") ?? new URL(request.url).host).split(",")[0]!.trim().toLowerCase().split(":")[0]!;

/**
 * The check runs on the real site only. A Turnstile widget works on the hostnames listed for it in Cloudflare, and the
 * preview addresses are not among them. The site moved from bounty.rest to rival.cx on 2026-12-05; rival.cx joins this
 * list once it has been added to the widget's hostnames in Cloudflare (hesis does that himself), or everyone on rival.cx
 * would be stuck on a check that can never pass. Until then rival.cx is not gated.
 */
const gatedHost = (host: string) => host === "bounty.rest" || host.endsWith(".bounty.rest");

/** Search engines and the fetchers that build link previews (Discord, X, iMessage, Slack…): they get the page itself, so links to rival still unfurl and still get indexed. */
const FETCHERS = /googlebot|google-inspectiontool|bingbot|duckduckbot|yandex|baiduspider|applebot|discordbot|twitterbot|facebookexternalhit|slackbot|telegrambot|whatsapp|linkedinbot|redditbot|pinterest|embedly|iframely|skypeuripreview|mastodon/i;

/** Set when Cloudflare says our secret key is wrong: the check is skipped until then, so a typo in a key can't lock everyone out. */
let brokenUntil = 0;

async function keys(): Promise<{ siteKey: string; secretKey: string } | null> {
  // The pass is a cookie signed with the login's key (session.server.ts). Without that key a pass could not be remembered, so nobody is asked.
  const [siteKey, secretKey, signing] = await Promise.all([secret("TURNSTILE_SITE_KEY"), secret("TURNSTILE_SECRET_KEY"), secret("DISCORD_CLIENT_SECRET")]);
  return siteKey && secretKey && signing ? { siteKey: siteKey.trim(), secretKey: secretKey.trim() } : null;
}

export type HumanGate = { siteKey: string; ray: string | null } | null;

/** What the page needs to show the check, or null when this visitor does not need one. */
export async function humanGate(request: Request): Promise<HumanGate> {
  if (!gatedHost(hostOf(request)) || Date.now() < brokenUntil) return null;
  if (FETCHERS.test(request.headers.get("user-agent") ?? "")) return null;
  const k = await keys();
  if (!k) return null;
  const passed = await verify<{ human?: boolean }>(readCookie(request, COOKIE));
  if (passed?.human) return null;
  // Cloudflare's own ID for this request, when the site sits behind Cloudflare: the part before the airport code.
  const ray = /^[0-9a-f]{8,32}/i.exec(request.headers.get("cf-ray") ?? "")?.[0] ?? null;
  return { siteKey: k.siteKey, ray };
}

/**
 * Asks Cloudflare whether `token` (what the widget handed the page) is a real, unused pass. On yes, the
 * Set-Cookie line that remembers it. When Cloudflare can't be reached, or says our own key is wrong, the
 * visitor is let through for ten minutes: an outage or a typo on our side should not close the site.
 */
export async function checkHuman(request: Request, token: string): Promise<{ ok: true; setCookie: string } | { ok: false; reason: string }> {
  const k = await keys();
  const pass = async (seconds: number) => ({ ok: true as const, setCookie: cookie(COOKIE, await sign({ human: true, iat: Date.now(), exp: Date.now() + seconds * 1000 }), seconds, sharedDomain(request)) });
  if (!k) return pass(DAY);
  if (!token) return { ok: false, reason: "The check didn't finish. Try it again." };
  const body = new URLSearchParams({ secret: k.secretKey, response: token });
  const ip = visitor(request);
  if (ip !== "unknown") body.set("remoteip", ip);
  let answer: { success?: boolean; "error-codes"?: string[] };
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(6_000) });
    answer = (await res.json()) as typeof answer;
  } catch (err) {
    console.error("[human] Cloudflare could not be reached, letting the visitor through:", err instanceof Error ? err.message : err);
    return pass(600);
  }
  if (answer.success === true) return pass(DAY);
  const codes = answer["error-codes"] ?? [];
  if (codes.some((code) => code === "invalid-input-secret" || code === "missing-input-secret")) {
    console.error("[human] Cloudflare rejected TURNSTILE_SECRET_KEY. The check is off until the key is fixed.");
    brokenUntil = Date.now() + 5 * 60_000;
    return pass(600);
  }
  return { ok: false, reason: codes.includes("timeout-or-duplicate") ? "That check ran out. Try it again." : "Cloudflare didn't accept that. Try it again." };
}
