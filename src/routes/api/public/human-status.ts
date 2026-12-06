import { createFileRoute } from "@tanstack/react-router";
import { secret } from "@/lib/secrets.server";
import { allow } from "@/lib/security.server";
import { readCookie, verify } from "@/lib/session.server";

/**
 * Whether the "are you human" check (human.server.ts) is switched on, for checking from a browser:
 * hesis said on 2026-11-23 that it never showed. Yes/no answers only, never a key. `on` needs both
 * Turnstile keys (site_secrets or the environment) and the login key the pass cookie is signed with;
 * `gatedHere` is whether this address is one the check runs on (bounty.rest and its subdomains);
 * `passedAlready` is whether this browser already holds a pass, which keeps the check away for a day.
 */
export const Route = createFileRoute("/api/public/human-status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const json = (status: number, body: unknown) => new Response(JSON.stringify(body, null, 1), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
        if (!allow("human-status", 60, 60_000)) return json(429, { ok: false, reason: "too-many" });
        const [siteKey, secretKey, signing] = await Promise.all([secret("TURNSTILE_SITE_KEY"), secret("TURNSTILE_SECRET_KEY"), secret("DISCORD_CLIENT_SECRET")]);
        const host = (request.headers.get("x-forwarded-host") ?? new URL(request.url).host).split(",")[0]!.trim().toLowerCase().split(":")[0]!;
        const passed = await verify<{ human?: boolean }>(readCookie(request, "human"));
        return json(200, {
          on: Boolean(siteKey && secretKey && signing),
          siteKeySet: Boolean(siteKey),
          secretKeySet: Boolean(secretKey),
          gatedHere: host === "bounty.rest" || host.endsWith(".bounty.rest"),
          passedAlready: Boolean(passed?.human),
        });
      },
    },
  },
});
