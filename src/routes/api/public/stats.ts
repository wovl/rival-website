import { createFileRoute } from "@tanstack/react-router";
import { apiGate } from "@/lib/agent-keys.server";
import { readStats } from "@/lib/discord.functions";

/**
 * Public server and member counts, and the biggest servers rival is in (the homepage's server row), as the docs
 * page "Status & public API" has promised since it was written; the route itself was only added on 2026-11-26,
 * with the API catalog (/.well-known/api-catalog) and its OpenAPI description (/openapi.json). The same data the
 * homepage shows, read from Discord at most every 30 seconds. Readable from any site (CORS open), GET only.
 */
export const Route = createFileRoute("/api/public/stats")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Per-minute limit; an agent key (POST /agent/auth) raises it.
        const gate = await apiGate(request);
        if (gate) return gate;
        try {
          const s = await readStats();
          return Response.json(
            { ok: true, servers: s.servers, users: s.users, commands: s.commands, shards: s.shards, top: s.top, checkedAt: s.checkedAt },
            { headers: { "cache-control": "public, max-age=30", "access-control-allow-origin": "*" } },
          );
        } catch {
          return Response.json({ ok: false, error: "Discord could not be reached" }, { status: 503, headers: { "access-control-allow-origin": "*" } });
        }
      },
    },
  },
});
