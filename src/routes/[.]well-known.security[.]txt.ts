import { createFileRoute } from "@tanstack/react-router";

/**
 * security.txt (RFC 9116), asked for by hesis on 2026-11-27: where to report a security problem with rival or
 * rival.cx. Contact is the support server, the same place the Privacy Policy's "Security" section sends people
 * (rival has no security email; when it gets one, put a `Contact: mailto:` line first). Expires is worked out on
 * each request as the start of the month eleven months ahead, so the file never goes out of date and is always
 * under the RFC's one-year limit. /security.txt answers the same.
 */
const ORIGIN = "https://rival.cx";

function body(): string {
  const now = new Date();
  const expires = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 11, 1));
  return [
    "# Security contact for rival (the Discord bot) and rival.cx.",
    "# Please report problems privately: open a ticket in the support server and ask for staff, rather than posting in public channels.",
    "Contact: https://discord.gg/rivalbot",
    `Expires: ${expires.toISOString().replace(/\.\d{3}Z$/, "Z")}`,
    "Preferred-Languages: en",
    `Canonical: ${ORIGIN}/.well-known/security.txt`,
    `Policy: ${ORIGIN}/privacy#security`,
    "",
  ].join("\n");
}

const HEADERS = { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400", "access-control-allow-origin": "*" };

export const Route = createFileRoute("/.well-known/security.txt")({
  server: {
    handlers: {
      GET: async () => new Response(body(), { status: 200, headers: HEADERS }),
      HEAD: async () => new Response(null, { status: 200, headers: HEADERS }),
    },
  },
});
