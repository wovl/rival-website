import { createFileRoute } from "@tanstack/react-router";

/**
 * The API catalog (RFC 9727): where an automated client finds rival.cx's public API, its OpenAPI description,
 * its docs and its health check. hesis asked for it on 2026-11-26 from an isitagentready.com scan. The homepage
 * points here with a Link header (src/server.ts). If an API is added, give it an entry here and in /openapi.json.
 */
const ORIGIN = "https://rival.cx";
const CATALOG = {
  linkset: [
    {
      anchor: `${ORIGIN}/api/public`,
      "service-desc": [{ href: `${ORIGIN}/openapi.json`, type: "application/vnd.oai.openapi+json;version=3.1" }],
      "service-doc": [{ href: `${ORIGIN}/docs/status-api`, type: "text/html" }],
      status: [{ href: `${ORIGIN}/api/public/health`, type: "application/json" }],
    },
  ],
};
const TYPE = 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"';
const LINK = `<${ORIGIN}/.well-known/api-catalog>; rel="api-catalog"`;

export const Route = createFileRoute("/.well-known/api-catalog")({
  server: {
    handlers: {
      GET: async () => new Response(JSON.stringify(CATALOG, null, 1), { status: 200, headers: { "content-type": TYPE, "cache-control": "public, max-age=3600", "access-control-allow-origin": "*", link: LINK } }),
      HEAD: async () => new Response(null, { status: 200, headers: { "content-type": TYPE, link: LINK } }),
    },
  },
});
