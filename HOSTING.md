# Hosting bounty

## Public bot details
- Application / client ID: `1551012019828691006`
- Bot name: bounty
- Discord authorization and dashboard login are already wired to this application ID.

## Private settings on your host
Add these using your hosting provider's private environment / secrets settings:
- `DISCORD_BOT_TOKEN`: your Discord bot token
- `DISCORD_CLIENT_SECRET`: your Discord application client secret
- `BOT_API_SECRET`: the same value as `DASHBOARD_SHARED_SECRET` in the bot's .env. With it set, the bot tells the website where it is by itself on every start (`/api/public/bot-link`), so `BOT_API_URL` is only a fallback.
- `BOT_API_URL` (optional): address of bounty's own settings API, e.g. `http://78.154.103.35:11982`. An IP address is rewritten to an sslip.io name, because Cloudflare Workers can't call a bare IP.

Do not use a `VITE_` prefix for either credential. They are read only by server code. They are intentionally not included in this download. Since credentials were previously pasted into chat, reset both in the Discord Developer Portal before putting the replacements on your host.

## Discord redirect
In Discord Developer Portal → your application → OAuth2 → Redirects, register:

`https://YOUR-HOST-DOMAIN/api/public/auth/callback`

Also add these if you log in from the Lovable preview or published site:
`https://id-preview--13407ac5-b01e-4c00-8a09-6f676b35d846.lovable.app/api/public/auth/callback`
`https://project--13407ac5-b01e-4c00-8a09-6f676b35d846.lovable.app/api/public/auth/callback`

Currently only `https://bounty.rest/api/public/auth/callback` is registered, so logging in from any other address shows Discord's "Invalid OAuth2 redirect_uri" page.

The hostname must match the website you log in from. Preview and production need separate redirect entries if you use both.

## Run and deploy
Install with `bun install` and run locally with `bun run dev`. Build for deployment with `bun run build`. This is a full-stack TanStack Start site configured for an edge-capable Cloudflare target, not a static HTML site. Your host must run the generated server output, support server routes and provide the private settings at runtime. A plain static-file upload cannot run Discord login or server data.

All images are included as real files in public/images (site images are in public/images/assets), so they load on any host. The music widget plays licensed catalog previews, not full Spotify tracks. Lyrics are an animated excerpt display, not timestamp-synchronized Spotify playback.

The dashboard lives at /dashboard (server list) and /dashboard/<server id>/<tab>. The sidebar shows the server's Discord banner when it has one. Overview and Members read live from Discord. Every other tab loads and saves through the bot's settings API (`GET/PUT /api/guilds/<id>/modules/<tab>`); the bot must accept the signed-in user (the proxy sends `x-bounty-user: <discord id>`), otherwise those tabs show a friendly "couldn't be loaded" card.