import { createFileRoute } from "@tanstack/react-router";
import { CLIENT_ID } from "@/lib/site";
import { cookie, longCookie, readCookie, safeNext, sharedDomain, sign, tagOf, type Session } from "@/lib/session.server";
import { secret as secret_ } from "@/lib/secrets.server";
import { botHeaders } from "@/lib/bot-sign.server";
import { botBase } from "@/lib/bot-base.server";

const MANAGE_GUILD = 0x20n;

/**
 * "Join the rival support server" was on: ask the bot (which holds the bot token) to add this person,
 * signed the same way as every dashboard request. Never blocks or breaks the login.
 */
async function joinSupport(userId: string, name: string, accessToken: string) {
  const [base, key] = await Promise.all([botBase(), secret_("BOT_API_SECRET")]);
  if (!base || !key) return;
  const to = new URL(`${base.replace(/\/+$/, "")}/api/site/join-support`);
  const body = JSON.stringify({ accessToken });
  await fetch(to, {
    method: "POST",
    headers: { "content-type": "application/json", ...(await botHeaders(key, { user: userId, name, method: "POST", target: to.pathname + to.search, body })) },
    body,
    signal: AbortSignal.timeout(4000),
  }).catch(() => undefined);
}
const ADMIN = 0x8n;

function back(location: string, extra: string[] = []) {
  const h = new Headers({ Location: location });
  h.append("Set-Cookie", cookie("oauth_state", "", 0));
  for (const c of extra) h.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers: h });
}

export const Route = createFileRoute("/api/public/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const origin = `${request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "")}://${request.headers.get("x-forwarded-host") ?? url.host}`;
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const expected = readCookie(request, "oauth_state");
        // Pressing Cancel on Discord's screen is not an error: back to where they were, with nothing said.
        if (url.searchParams.get("error") === "access_denied") return back("/dashboard", [cookie("oauth_next", "", 0), cookie("oauth_join", "", 0)]);
        if (!code || !state || !expected || state !== expected) return back("/dashboard?error=state");

        const secret = await secret_("DISCORD_CLIENT_SECRET");
        if (!secret) return back("/dashboard?error=config");

        const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: CLIENT_ID,
            client_secret: secret,
            grant_type: "authorization_code",
            code,
            redirect_uri: `${origin}/api/public/auth/callback`,
          }),
        });
        if (!tokenRes.ok) {
          console.error("token exchange failed", tokenRes.status, await tokenRes.text());
          return back("/dashboard?error=token");
        }
        const { access_token } = (await tokenRes.json()) as { access_token: string };
        const auth = { Authorization: `Bearer ${access_token}` };
        const [uRes, gRes] = await Promise.all([
          fetch("https://discord.com/api/v10/users/@me", { headers: auth }),
          fetch("https://discord.com/api/v10/users/@me/guilds", { headers: auth }),
        ]);
        if (!uRes.ok || !gRes.ok) return back("/dashboard?error=profile");
        const u = await uRes.json();
        if (typeof u?.id !== "string" || !/^\d{17,20}$/.test(u.id) || typeof u.username !== "string") return back("/dashboard?error=profile");
        const gs = (await gRes.json()) as { id: string; name: string; icon: string | null; owner: boolean; permissions: string }[];
        // Every server they own or manage, their own first, up to 100 (it was 40, in Discord's order, so
        // someone who runs many servers could find the one they came for missing).
        const guilds = gs
          .filter((g) => g.owner || (BigInt(g.permissions) & (MANAGE_GUILD | ADMIN)) !== 0n)
          .sort((a, b) => Number(b.owner) - Number(a.owner))
          .slice(0, 100)
          .map((g) => ({ id: g.id, name: g.name.slice(0, 40), icon: g.icon, owner: g.owner }));
        const session: Session = {
          // Badges for the dashboard's profile card: the public flags and the Nitro type come with "identify".
          user: { id: u.id, username: u.username, global_name: u.global_name ?? null, avatar: u.avatar ?? null, flags: Number(u.public_flags ?? u.flags ?? 0) || 0, premium: Number(u.premium_type ?? 0) || 0, tag: tagOf(u) },
          guilds,
          iat: Date.now(),
          exp: Date.now() + 7 * 24 * 3600_000,
        };
        const joined = readCookie(request, "oauth_join") === "1";
        if (joined) await joinSupport(u.id, u.global_name ?? u.username, access_token);
        const next = readCookie(request, "oauth_next") ?? "";
        let target = safeNext(next) || "/dashboard";
        // First login (or new terms since the last one): a few quick questions and the terms first.
        // If the answers can't be read, the login carries on as normal.
        const { onboarded } = await import("@/lib/onboarding.server");
        if ((await onboarded(u.id)) === false)
          target = `/welcome?next=${encodeURIComponent(target)}${joined ? "&joined=1" : ""}`;
        // They came back from adding rival to a server (login.ts, ?add=): for the next few minutes the
        // dashboard asks Discord afresh whether rival is in it, instead of trusting a list half a minute old.
        const added = url.searchParams.get("guild_id") ?? "";
        const fresh = /^\d{17,20}$/.test(added) ? [cookie("added", added, 300)] : [];
        // The login can be long (up to 100 servers), so it goes out in as many cookies as it needs.
        return back(target, [...longCookie("session", await sign(session), 7 * 24 * 3600, sharedDomain(request)), ...fresh, cookie("oauth_next", "", 0), cookie("oauth_join", "", 0)]);
      },
    },
  },
});
