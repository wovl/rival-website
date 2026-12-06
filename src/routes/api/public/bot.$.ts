import { createFileRoute } from "@tanstack/react-router";
import { botHeaders } from "@/lib/bot-sign.server";
import { readCookie, verify, type Session } from "@/lib/session.server";
import { secret as secret_ } from "@/lib/secrets.server";
import { allow, fromOurPages, notFromOurPages } from "@/lib/security.server";
import { botBase, botBaseSource, forgetLink, tryOffer } from "@/lib/bot-base.server";
import { diag, errorWords } from "@/lib/site-store.server";

/**
 * Forwards dashboard requests to rival's own settings API (the bot process).
 *
 * What gets through:
 *   - only a signed-in person, and only from our own pages when the request changes something
 *   - only the parts of the bot's API the dashboard uses (guilds/…, premium…, me); its login, admin,
 *     webhook and website-only routes cannot be reached from a browser through here
 *   - only plain path segments: letters, digits, "-" and "_". No dots and no percent signs, so a path
 *     cannot be written one way for the check below and read another way by the bot
 *   - /guilds/:id only for a server in the person's login. The bot then asks Discord whether they
 *     still have Manage Server right now, which is the check that counts.
 *   - a member's card (guilds/:id/memberlist/:user) gets ?mutuals= set here from the person's login,
 *     replacing anything the browser sent.
 * Every forwarded request is signed for this person, this path and this body (bot-sign.server.ts).
 */
const SEGMENT = /^[A-Za-z0-9_-]{1,64}$/;
const AREAS = new Set(["guilds", "premium", "me"]);
const MAX_BODY = 100_000;
/** The bot takes up to 1.4 MB on its upload path (serversettings.js); a 1 MB picture is about 1.37 MB as base64. */
const UPLOAD_MAX = 1_400_000;

const refuse = (status: number, error: string) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });

async function forward(request: Request, splat: string) {
  const write = !["GET", "HEAD"].includes(request.method);
  if (write && !fromOurPages(request)) return notFromOurPages();
  const base = await botBase();
  if (!base) {
    await diag("bot-no-address", { host: new URL(request.url).host });
    return refuse(503, "The bot's settings API is not configured.");
  }
  const session = await verify<Session>(readCookie(request, "session"));
  if (!session) return refuse(401, "Log in first.");
  if (!allow(`bot:${session.user.id}`, 240, 60_000)) return refuse(429, "Slow down a little and try again in a moment.");

  const parts = splat.split("/").filter(Boolean);
  if (!parts.length || parts.length > 8 || !parts.every((p) => SEGMENT.test(p)) || !AREAS.has(parts[0]!)) return refuse(400, "Bad path");
  if (parts[0] === "guilds" && parts.length > 1) {
    const gid = parts[1]!;
    if (!/^\d{17,20}$/.test(gid)) return refuse(400, "Bad path");
    if (!session.guilds.some((g) => g.id === gid)) {
      // A role the owner let into the dashboard (the bot checks it again on its side).
      const { isStaffGuild } = await import("@/lib/staff-guilds.server");
      if (!(await isStaffGuild({ id: session.user.id, name: session.user.username }, gid))) return refuse(403, "You don't manage this server.");
    }
  }

  // Proves to the bot that this request really comes from the website for this signed-in user.
  // The bot checks it with DASHBOARD_SHARED_SECRET (the same value as BOT_API_SECRET here).
  const secret = await secret_("BOT_API_SECRET");
  if (!secret) return refuse(503, "BOT_API_SECRET is not set on the website, so the bot cannot trust its requests.");

  // The assistant asks a model and then saves, which takes longer than any other request; it is also asked for less often.
  const assistant = parts[0] === "guilds" && parts[2] === "assistant" && parts.length === 3;
  if (assistant && write && !allow(`assistant:${session.user.id}`, 20, 60_000)) return refuse(429, "Slow down a little and try again in a moment.");

  // Server Settings pictures (emoji, stickers, the server's picture) travel as data: addresses on that one path only.
  // The two paths that carry a picture: Server Settings (icon, emoji, stickers) and the bot profile (avatar, banner).
  const upload = parts[0] === "guilds" && (parts[2] === "server" || parts[2] === "botprofile") && parts[3] === "upload" && parts.length === 4;
  const max = upload ? UPLOAD_MAX : MAX_BODY;
  if (upload && write && !allow(`upload:${session.user.id}`, 20, 60_000)) return refuse(429, "Slow down a little and try again in a moment.");
  let body: ArrayBuffer | null = null;
  if (write) {
    if (Number(request.headers.get("content-length") ?? 0) > max) return refuse(413, "That request is too large.");
    body = await request.arrayBuffer();
    if (body.byteLength > max) return refuse(413, "That request is too large.");
  }
  // Built from the checked segments, never from the address as it was typed.
  const to = new URL(`${base.replace(/\/+$/, "")}/api/${parts.join("/")}${new URL(request.url).search}`);
  // A member's card lists the servers you and they are both in. Which servers are yours comes from your
  // login, added here; a list the browser sends is dropped, so nobody can ask about servers they aren't in.
  if (parts[0] === "guilds" && parts[2] === "memberlist" && parts.length === 4 && request.method === "GET") {
    to.searchParams.delete("mutuals");
    const mine = session.guilds.map((g) => g.id).filter((id) => /^\d{17,20}$/.test(id)).slice(0, 50);
    if (mine.length) to.searchParams.set("mutuals", mine.join(","));
  }
  // Signed exactly as the bot will receive it: the path and query of the address being called.
  const headers = new Headers(await botHeaders(secret, { user: session.user.id, name: session.user.global_name ?? session.user.username, method: request.method, target: to.pathname + to.search, body }));
  const ct = request.headers.get("content-type");
  if (ct) headers.set("content-type", ct);
  try {
    const res = await fetch(to, { method: request.method, headers, body: write ? body : null, signal: AbortSignal.timeout(assistant ? 75_000 : 20_000) });
    // Only JSON comes back from the bot. Saying so (and nothing else) means a reply can never be read as a page.
    const type = res.headers.get("content-type") ?? "";
    return new Response(res.body, {
      status: res.status,
      headers: { "content-type": type.startsWith("application/json") ? type : "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" },
    });
  } catch (err) {
    // Ask where the bot is again next time, and leave a note of what happened for whoever is fixing it.
    forgetLink();
    // The bot may be somewhere else now: look where it last said it was, so the next try reaches it.
    void tryOffer().catch(() => undefined);
    await diag("bot-unreachable", { base, from: await botBaseSource().catch(() => null), area: parts[0], method: request.method, why: errorWords(err), host: new URL(request.url).host });
    return refuse(502, "rival's settings API is offline right now.");
  }
}

export const Route = createFileRoute("/api/public/bot/$")({
  server: {
    handlers: {
      GET: ({ request, params }) => forward(request, params._splat ?? ""),
      POST: ({ request, params }) => forward(request, params._splat ?? ""),
      PUT: ({ request, params }) => forward(request, params._splat ?? ""),
      PATCH: ({ request, params }) => forward(request, params._splat ?? ""),
      DELETE: ({ request, params }) => forward(request, params._splat ?? ""),
    },
  },
});
