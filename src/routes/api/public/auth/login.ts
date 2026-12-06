import { createFileRoute } from "@tanstack/react-router";
import { CLIENT_ID } from "@/lib/site";
import { cookie, safeNext } from "@/lib/session.server";

export const Route = createFileRoute("/api/public/auth/login")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const host = (request.headers.get("x-forwarded-host") ?? url.host).split(",")[0]!.trim().toLowerCase().split(":")[0]!;
        // Discord only sends people back to the callback addresses listed for the app, and only
        // https://rival.cx/api/public/auth/callback is listed for the live site. A login started anywhere
        // else that serves the site (www., docs. or support.rival.cx, or Lovable's published address)
        // came back as "Invalid OAuth2 redirect_uri" (hesis, 19:26 on 2026-11-23), so it starts again on
        // rival.cx with the same request; the login cookie is shared with the subdomains anyway.
        if (host !== "rival.cx" && (host.endsWith(".rival.cx") || host === "host-it-with-heart.lovable.app")) {
          return new Response(null, { status: 302, headers: { Location: `https://rival.cx${url.pathname}${url.search}`, "Cache-Control": "no-store" } });
        }
        const origin = `${request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "")}://${request.headers.get("x-forwarded-host") ?? url.host}`;
        const state = crypto.randomUUID();
        // ?add=<server id>: the dashboard's "Add rival" button. One Discord screen both adds rival to that
        // server and logs the person in, and Discord then sends them back here, so they land on the server's
        // dashboard instead of being left on Discord's "Authorised" page (Discord calls this advanced bot
        // authorization: the bot scope beside others, with a redirect).
        const add = url.searchParams.get("add") ?? "";
        const adding = /^\d{17,20}$/.test(add);
        const params = new URLSearchParams({
          client_id: CLIENT_ID,
          response_type: "code",
          // "Join the rival support server" on the login page adds guilds.join, so the bot can add them.
          scope: adding ? "identify guilds bot applications.commands" : url.searchParams.get("join") === "1" ? "identify guilds guilds.join" : "identify guilds",
          redirect_uri: `${origin}/api/public/auth/callback`,
          state,
          ...(adding ? { permissions: "8", guild_id: add, disable_guild_select: "true", integration_type: "0" } : { prompt: "none" }),
        });
        // Our own paths, or a page on a rival.cx subdomain; never another site.
        const safe = adding ? `/dashboard/${add}/overview` : safeNext(url.searchParams.get("next"));
        const headers = new Headers({ Location: `https://discord.com/oauth2/authorize?${params}` });
        headers.append("Set-Cookie", cookie("oauth_state", state, 600));
        headers.append("Set-Cookie", cookie("oauth_next", safe, 600));
        headers.append("Set-Cookie", cookie("oauth_join", url.searchParams.get("join") === "1" ? "1" : "", 600));
        return new Response(null, { status: 302, headers });
      },
    },
  },
});
