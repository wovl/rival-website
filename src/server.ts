import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { withSecurityHeaders } from "./lib/security-headers";
import { fallbackMarkdown, markdownResponse, pageMarkdown, wantsMarkdown } from "./lib/markdown.server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

/**
 * Link headers on the homepage (RFC 8288, RFC 9727 section 3): where an agent finds the API catalog, the
 * OpenAPI description, the API's docs, auth.md and the page as markdown.
 */
const HOME_LINKS = [
  '</.well-known/api-catalog>; rel="api-catalog"',
  '</openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json;version=3.1"',
  '</docs/status-api>; rel="service-doc"; type="text/html"',
  '</auth.md>; rel="describedby"; type="text/markdown"',
  '</>; rel="alternate"; type="text/markdown"',
].join(", ");
function linkHome(response: Response) {
  try { response.headers.append("link", HOME_LINKS); } catch { /* headers that can't be changed */ }
}

function varyOnAccept(response: Response) {
  try {
    const vary = response.headers.get("vary");
    if (!vary || !/(^|,)\s*accept\s*(,|$)/i.test(vary)) response.headers.set("vary", vary ? `${vary}, Accept` : "Accept");
  } catch { /* headers that can't be changed: leave them */ }
}

/** The markdown for a page: written from the site's data when there is a version, else the rendered page's title. */
async function asMarkdown(request: Request, handler: ServerEntry, env: unknown, ctx: unknown): Promise<Response> {
  const path = new URL(request.url).pathname;
  const head = request.method === "HEAD";
  const written = pageMarkdown(path);
  if (written) {
    const res = markdownResponse(written, 200, head);
    if (path === "/") linkHome(res);
    return res;
  }
  const headers = new Headers(request.headers);
  headers.set("accept", "text/html");
  const html = await handler.fetch(new Request(request.url, { method: "GET", headers }), env, ctx);
  // Redirects stay redirects (an old link, a page that moved to a subdomain).
  if (html.status >= 300 && html.status < 400) return html;
  const text = (html.headers.get("content-type") ?? "").includes("text/html") ? await html.text() : "";
  return markdownResponse(fallbackMarkdown(path, text), html.status >= 500 ? 500 : html.status, head);
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    // Every reply leaves through here, so this is where the security headers go on.
    try {
      const handler = await getServerEntry();
      // An agent asking for markdown gets the page written as markdown (lib/markdown.server.ts); browsers ask for HTML.
      if (wantsMarkdown(request)) return withSecurityHeaders(request, await asMarkdown(request, handler, env, ctx));
      const response = await normalizeCatastrophicSsrResponse(await handler.fetch(request, env, ctx));
      // A page can be HTML or markdown depending on Accept, so caches must keep the two apart.
      if ((response.headers.get("content-type") ?? "").includes("text/html")) {
        varyOnAccept(response);
        if (new URL(request.url).pathname === "/") linkHome(response);
      }
      return withSecurityHeaders(request, response);
    } catch (error) {
      console.error(error);
      return withSecurityHeaders(request, new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      }));
    }
  },
};
