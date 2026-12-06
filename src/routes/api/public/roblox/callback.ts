import { createFileRoute } from "@tanstack/react-router";
import { cookie, readCookie } from "@/lib/session.server";
import { TOKEN, USERINFO, botRoblox, robloxApp, sessionOf } from "@/lib/roblox.server";

/**
 * Where Roblox sends people back after its sign-in. Checks the state against the cookie set by /login, trades the
 * code for a token on this server (with the PKCE verifier and the app's secret), asks Roblox who signed in, and
 * tells the bot to link that Roblox account to the Discord account that started it (signed for that person).
 * The token is used once and not kept.
 */
export const Route = createFileRoute("/api/public/roblox/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const [state, verifier, discordId, guild] = (readCookie(request, "rbx_oauth") ?? "").split(".");
        const clear = cookie("rbx_oauth", "", 0);
        const back = (q: string) => {
          const headers = new Headers({ Location: `/verify${guild && /^\d{17,20}$/.test(guild) ? `/${guild}` : ""}?${q}`, "Cache-Control": "no-store" });
          headers.append("Set-Cookie", clear);
          return new Response(null, { status: 302, headers });
        };
        if (url.searchParams.get("error")) return back("error=cancelled");
        const code = url.searchParams.get("code") ?? "";
        if (!state || !verifier || state !== url.searchParams.get("state") || !code) return back("error=expired");
        const session = await sessionOf(request);
        if (!session || session.user.id !== discordId) return back("error=login");
        const app = await robloxApp();
        if (!app) return back("error=setup");
        const tokenRes = await fetch(TOKEN, {
          method: "POST",
          // Roblox's documented form: the app's ID and secret in the body beside the code and the PKCE verifier.
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ grant_type: "authorization_code", code, code_verifier: verifier, client_id: app.id, client_secret: app.secret }),
          signal: AbortSignal.timeout(10_000),
        }).catch(() => null);
        const token = tokenRes?.ok ? ((await tokenRes.json().catch(() => null)) as { access_token?: string } | null)?.access_token : null;
        if (!token) return back("error=roblox");
        const info = await fetch(USERINFO, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) })
          .then((r) => (r.ok ? (r.json() as Promise<{ sub?: string; preferred_username?: string; nickname?: string; name?: string }>) : null)).catch(() => null);
        if (!info?.sub || !/^\d{1,19}$/.test(info.sub)) return back("error=roblox");
        const linked = await botRoblox(session.user, "POST", "link", { robloxId: info.sub, name: info.preferred_username ?? "", displayName: info.nickname ?? info.name ?? "", guildId: guild || undefined });
        if (!linked) return back("error=bot");
        if (!linked.ok) return back(`error=refused&why=${encodeURIComponent(String(linked.data?.["error"] ?? "")).slice(0, 300)}`);
        const name = String((linked.data?.["linked"] as { name?: string } | undefined)?.name ?? info.preferred_username ?? "");
        const updated = linked.data?.["updated"] as { added?: number; removed?: number } | null | undefined;
        return back(`linked=${encodeURIComponent(name)}${updated ? `&added=${updated.added ?? 0}&removed=${updated.removed ?? 0}` : ""}`);
      },
    },
  },
});
