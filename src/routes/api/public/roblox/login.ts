import { createFileRoute } from "@tanstack/react-router";
import { cookie } from "@/lib/session.server";
import { AUTHORIZE, challengeOf, randomToken, robloxApp, sessionOf } from "@/lib/roblox.server";

/**
 * Starts Roblox's own sign-in for rival.cx/verify (OAuth 2.0 with PKCE; the callback is
 * /api/public/roblox/callback). Needs a Discord login first: the Roblox account is linked to that person.
 * ?guild=<id> is carried through, so their roles there are brought up to date once linked.
 */
export const Route = createFileRoute("/api/public/roblox/login")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const guild = /^\d{17,20}$/.test(url.searchParams.get("guild") ?? "") ? url.searchParams.get("guild")! : "";
        const back = `/verify${guild ? `/${guild}` : ""}`;
        const go = (to: string, extra: string[] = []) => {
          const headers = new Headers({ Location: to, "Cache-Control": "no-store" });
          for (const c of extra) headers.append("Set-Cookie", c);
          return new Response(null, { status: 302, headers });
        };
        const session = await sessionOf(request);
        if (!session) return go(`/api/public/auth/login?next=${encodeURIComponent(back)}`);
        const app = await robloxApp();
        if (!app) return go(`${back}?error=setup`);
        const origin = url.host === "localhost" || url.host.startsWith("127.") ? url.origin : `https://${url.host}`;
        const state = randomToken(18);
        const verifier = randomToken(48);
        const params = new URLSearchParams({
          client_id: app.id,
          redirect_uri: `${origin}/api/public/roblox/callback`,
          scope: "openid profile",
          response_type: "code",
          state,
          code_challenge: await challengeOf(verifier),
          code_challenge_method: "S256",
        });
        // The state, the PKCE verifier, the Discord ID it was started for and the server, for ten minutes.
        return go(`${AUTHORIZE}?${params}`, [cookie("rbx_oauth", [state, verifier, session.user.id, guild].join("."), 600)]);
      },
    },
  },
});
