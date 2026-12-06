import { createFileRoute } from "@tanstack/react-router";
import { apiGate } from "@/lib/agent-keys.server";
import { botBase, botBaseSource, forgetLink, tryOffer } from "@/lib/bot-base.server";
import { diag, errorWords } from "@/lib/site-store.server";

/** Public, cache-friendly proxy for the bot's /api/public/health (status page). */
export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Per-minute limit; an agent key (POST /agent/auth) raises it.
        const gate = await apiGate(request);
        if (gate) return gate;
        const base = await botBase();
        if (!base) {
          await diag("bot-no-address", { host: new URL(request.url).host });
          return Response.json({ ok: false, error: "the bot has not linked itself yet, and BOT_API_URL is not set" }, { status: 503 });
        }
        try {
          const res = await fetch(`${base.replace(/\/+$/, "")}/api/public/health`, { signal: AbortSignal.timeout(6_000) });
          if (!res.ok) {
            await diag("health-bad", { base, from: await botBaseSource().catch(() => null), status: res.status, host: new URL(request.url).host });
            return Response.json({ ok: false, error: `bot answered ${res.status}` }, { status: 502 });
          }
          // Once in ten minutes from each server instance: that the bot answers, and where.
          await diag("health-ok", { base, from: await botBaseSource().catch(() => null), host: new URL(request.url).host }, 10 * 60_000);
          return new Response(res.body, { status: 200, headers: { "content-type": "application/json", "cache-control": "public, max-age=20", "access-control-allow-origin": "*" } });
        } catch (err) {
          forgetLink();
          await diag("health-unreachable", { base, from: await botBaseSource().catch(() => null), why: errorWords(err), host: new URL(request.url).host });
          // The bot may be somewhere else now: try where it last said it was.
          const moved = await tryOffer();
          if (moved) {
            const again = await fetch(`${moved}/api/public/health`, { signal: AbortSignal.timeout(6_000) }).catch(() => null);
            if (again?.ok) return new Response(again.body, { status: 200, headers: { "content-type": "application/json", "cache-control": "public, max-age=20", "access-control-allow-origin": "*" } });
          }
          return Response.json({ ok: false, error: "bot unreachable" }, { status: 502 });
        }
      },
    },
  },
});
