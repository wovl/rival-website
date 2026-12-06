import { createFileRoute } from "@tanstack/react-router";
import { botBase, forgetLink, tryOffer } from "@/lib/bot-base.server";
import { allow, fromOurPages, notFromOurPages } from "@/lib/security.server";

/**
 * The cinema's two routes (rival.cx/cinema/<id>), passed to the bot's /api/public/cinema/<id> (its
 * modules/cinema/api.js), which holds the room:
 *   GET  /api/public/cinema/<id>?v=&wait=&host=   the room, held up to `wait` seconds until it changes
 *   POST /api/public/cinema/<id>/control           the host's controls, with the host token in the body
 * The room id is the only way in (12 random characters). Writes must come from our own pages. Nothing else of the
 * bot's API can be reached through here.
 */
const ID = /^[A-Za-z0-9_-]{12}$/;
const WAIT = 20;

const refuse = (status: number, error: string) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });
const who = (request: Request) => request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "someone";

async function forward(request: Request, splat: string) {
  const parts = splat.split("/").filter(Boolean);
  const id = parts[0] ?? "";
  const control = parts[1] === "control" && parts.length === 2;
  if (!ID.test(id) || (parts.length > 1 && !control)) return refuse(404, "No cinema here.");
  const write = request.method !== "GET";
  if (write && !control) return refuse(405, "Not allowed.");
  if (!write && control) return refuse(405, "Not allowed.");
  if (write && !fromOurPages(request)) return notFromOurPages();
  // A long-poll is a few requests a minute per viewer; this only stops a script hammering it.
  if (!allow(`cinema:${who(request)}`, write ? 60 : 240, 60_000)) return refuse(429, "Slow down a little and try again in a moment.");

  const base = await botBase();
  if (!base) return refuse(503, "rival can't be reached right now.");
  const src = new URL(request.url);
  const to = new URL(`${base.replace(/\/+$/, "")}/api/public/cinema/${id}${control ? "/control" : ""}`);
  if (!write) {
    const v = src.searchParams.get("v");
    const wait = Math.min(Math.max(Number(src.searchParams.get("wait")) || 0, 0), WAIT);
    const host = src.searchParams.get("host");
    if (v && /^\d{1,9}$/.test(v)) to.searchParams.set("v", v);
    if (wait) to.searchParams.set("wait", String(wait));
    if (host && /^[A-Za-z0-9_-]{8,64}$/.test(host)) to.searchParams.set("host", host);
  }
  let body: string | null = null;
  if (write) {
    if (Number(request.headers.get("content-length") ?? 0) > 4000) return refuse(413, "That request is too large.");
    body = await request.text();
    if (body.length > 4000) return refuse(413, "That request is too large.");
  }
  const call = (url: URL) => fetch(url, {
    method: request.method,
    headers: write ? { "content-type": "application/json", "x-bounty": "1" } : {},
    body,
    signal: AbortSignal.timeout((write ? 10 : WAIT + 8) * 1000),
  });
  try {
    const res = await call(to);
    return new Response(res.body, { status: res.status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-robots-tag": "noindex" } });
  } catch {
    forgetLink();
    const moved = await tryOffer().catch(() => null);
    if (moved) {
      const again = await call(new URL(to.pathname + to.search, moved)).catch(() => null);
      if (again) return new Response(again.body, { status: again.status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
    }
    return refuse(502, "rival can't be reached right now.");
  }
}

export const Route = createFileRoute("/api/public/cinema/$")({
  server: {
    handlers: {
      GET: ({ request, params }) => forward(request, params._splat ?? ""),
      POST: ({ request, params }) => forward(request, params._splat ?? ""),
    },
  },
});
