import { createFileRoute } from "@tanstack/react-router";
import { issueKey, mayRegister, KEY_DAYS, LIMIT_ANON, LIMIT_KEY, REGISTER_PER_HOUR } from "@/lib/agent-keys.server";

/**
 * Agent registration (hesis, 2026-11-27: "Build real agent keys", after an Auth.md scan). POST gives an AI agent or
 * script an anonymous agent key for rival.cx's public API (src/lib/agent-keys.server.ts): no account, no email,
 * nothing stored. GET explains it. Described in /auth.md and /openapi.json; change all three together.
 *
 * Open to every site on purpose (like the Stripe webhook and the bot link, it does not use fromOurPages): it is for
 * clients that are not rival.cx's own pages. It only hands out a key that raises a rate limit on public data, and
 * it is limited to a few keys an hour per address.
 */
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

const ABOUT = {
  register_uri: "https://rival.cx/agent/auth",
  method: "POST",
  identity_type: "anonymous",
  credential_type: "bearer",
  request: "POST with no body, or a JSON body (any fields are ignored and nothing is stored).",
  use: "Send the key as `Authorization: Bearer <key>` to https://rival.cx/api/public/stats and https://rival.cx/api/public/health.",
  limits: { without_key_per_minute: LIMIT_ANON, with_key_per_minute: LIMIT_KEY, new_keys_per_hour_per_address: REGISTER_PER_HOUR, key_lifetime_days: KEY_DAYS },
  docs: "https://rival.cx/auth.md",
};

export const Route = createFileRoute("/agent/auth")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async () => Response.json(ABOUT, { headers: { ...CORS, "cache-control": "public, max-age=3600" } }),
      POST: async ({ request }) => {
        if (!mayRegister(request)) {
          return Response.json(
            { error: "rate_limited", error_description: `At most ${REGISTER_PER_HOUR} new keys an hour from one address. Keep using the key you have: it lasts ${KEY_DAYS} days.` },
            { status: 429, headers: { ...CORS, "retry-after": "3600" } },
          );
        }
        const k = await issueKey();
        if (!k) {
          return Response.json({ error: "temporarily_unavailable", error_description: "Agent keys can't be issued right now. The public API still works without one." }, { status: 503, headers: CORS });
        }
        return Response.json(
          {
            api_key: k.key,
            token_type: "Bearer",
            agent_id: k.id,
            issued_at: new Date(k.issuedAt).toISOString(),
            expires_at: new Date(k.expiresAt).toISOString(),
            expires_in: Math.round((k.expiresAt - k.issuedAt) / 1000),
            use: ABOUT.use,
            scope: "public:read",
            rate_limit_per_minute: LIMIT_KEY,
          },
          { status: 201, headers: { ...CORS, "cache-control": "no-store" } },
        );
      },
    },
  },
});
