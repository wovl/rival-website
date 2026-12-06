# rival.cx auth.md

How AI agents and other automated tools can use rival.cx, and what needs a sign-in.

## Who this is for

Agents, crawlers and scripts reading rival.cx, the website of rival, a Discord bot.

## No sign-in needed

Everything public can be read without a key, account or token:

- Every public page, as HTML or as markdown: send `Accept: text/markdown`.
- `GET https://rival.cx/api/public/health`: whether the bot is up, and how fast each part answers.
- `GET https://rival.cx/api/public/stats`: server and member counts, and the biggest servers rival is in.
- The API catalog at `https://rival.cx/.well-known/api-catalog`, and its OpenAPI description at `https://rival.cx/openapi.json`.
- Every page's address at `https://rival.cx/sitemap.xml`.

Please poll the two API endpoints once a minute at most; their answers are cached for 20 to 30 seconds anyway.

## Agent registration

Agents can register for an **agent key**. It is optional: everything above works without one, and a key opens nothing private. What it gives is a higher rate limit on the public API.

- **Registration endpoint:** `POST https://rival.cx/agent/auth` (`GET` on the same address describes it as JSON).
- **Method:** anonymous. No account, email, Discord login or approval. Send the request with no body, or with a JSON body (any fields are ignored). Nothing about the agent is stored.
- **Response:** `201` with JSON: `api_key`, `token_type` (`Bearer`), `agent_id`, `issued_at`, `expires_at`, `expires_in` (seconds), `scope` (`public:read`) and `rate_limit_per_minute`.
- **Limits:** at most 5 new keys an hour from one address (`429` with `Retry-After` beyond that). A key lasts 90 days; register again when it expires.

```
curl -X POST https://rival.cx/agent/auth
```

### Using the key

Send it as a bearer token in the `Authorization` header:

```
curl -H "Authorization: Bearer <api_key>" https://rival.cx/api/public/stats
```

- **Works on:** `GET /api/public/stats` and `GET /api/public/health`.
- **Rate limits:** 30 requests a minute per address without a key, 300 a minute per key with one. Over the limit is `429` with `Retry-After: 60`.
- **An invalid or expired key** gets `401` with `WWW-Authenticate: Bearer error="invalid_token"`. Register a new one, or send no key.
- **Keep it to yourself.** A key is not tied to a person, but anyone holding it uses its limit.
- **Revocation:** rival can turn off every key issued before a given moment; single keys are not revoked and simply expire.

An agent key cannot be used on the dashboard or to change anything in a Discord server. That still needs a person, as below.

## What needs a person

Changing a Discord server's rival settings (the dashboard at `https://rival.cx/dashboard`) needs a person:

- They sign in on rival.cx with Discord in their own browser. The site keeps a signed session cookie; Discord passwords and tokens never reach it.
- They must have Manage Server (or own the server). The bot checks this again on every request.
- Those requests are signed for that person by the website. They can't be made with any credential an agent could be given.

An agent should never ask anyone for their Discord token, password or session cookie. rival's staff never ask for them either.

## Using the bot itself

The bot is used inside Discord, through its commands. To add it to a server, a person with Manage Server opens: https://discord.com/oauth2/authorize?client_id=1551012019828691006&scope=bot%20applications.commands&permissions=8&integration_type=0

## Contact

The support server: https://discord.gg/rivalbot
