import { createServerFn } from "@tanstack/react-start";
import { getRequestHost } from "@tanstack/react-start/server";

export type SiteHost = "docs" | "support" | "main";
const kind = (host: string): SiteHost => {
  const h = host.toLowerCase();
  return h.startsWith("docs.") ? "docs" : h.startsWith("support.") ? "support" : "main";
};

/** Which face of the site this request is for: docs.rival.cx, support.rival.cx, or the main site. */
export const getSiteHost = createServerFn({ method: "GET" }).handler(async (): Promise<SiteHost> => kind(getRequestHost({ xForwardedHost: true })));

/** Same check from either side: the browser knows its own host; on the server, ask the request. */
export async function siteHost(): Promise<SiteHost> {
  if (typeof window !== "undefined") return kind(window.location.hostname);
  return getSiteHost();
}

/** Kept for the homepage redirect. */
export async function isDocsHost(): Promise<boolean> {
  return (await siteHost()) === "docs";
}

/**
 * Discord login, then back to `path`. On a rival.cx subdomain the login runs on rival.cx (where the
 * Discord redirect is registered) and comes back here; the session cookie is shared across *.rival.cx.
 */
export function loginHref(path: string): string {
  if (typeof window !== "undefined") {
    const h = window.location.hostname;
    if (h.endsWith(".rival.cx")) return `https://rival.cx/api/public/auth/login?next=${encodeURIComponent(window.location.origin + path)}`;
  }
  return `/api/public/auth/login?next=${encodeURIComponent(path)}`;
}

/** The host name of this request (rival.cx, docs.rival.cx, the lovable.app address…). */
export const getHostName = createServerFn({ method: "GET" }).handler(async (): Promise<string> => getRequestHost({ xForwardedHost: true }).toLowerCase().split(":")[0]!);
async function hostName(): Promise<string> {
  if (typeof window !== "undefined") return window.location.hostname.toLowerCase();
  return getHostName();
}

// Whether docs./support.rival.cx actually serve the site. Only a real copy of the site counts: its own
// favicon, answered with 200 and SVG inside. A redirect (Lovable still forwarding the subdomain), an error
// page (Cloudflare's "Error 1000: DNS points to prohibited IP" comes back as 403), or no answer at all all
// mean "stay on rival.cx". hesis was sent to that Error 1000 page on 2026-11-23 when 403 counted as live
// and a check from the browser, which cannot tell an error page from a real one, was trusted; both are gone.
const liveCache = new Map<string, { at: number; live: boolean }>();
export const getSubdomainLive = createServerFn({ method: "GET" })
  .inputValidator((d: { sub: "docs" | "support" }) => ({ sub: d.sub === "support" ? "support" : "docs" }) as const)
  .handler(async ({ data }): Promise<boolean> => {
    const hit = liveCache.get(data.sub);
    if (hit && Date.now() - hit.at < 5 * 60_000) return hit.live;
    let live = false;
    try {
      const res = await fetch(`https://${data.sub}.rival.cx/favicon.svg`, { redirect: "manual", signal: AbortSignal.timeout(3000) });
      if (res.status === 200) live = /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test((await res.text()).slice(0, 400));
    } catch { /* unreachable: not live */ }
    liveCache.set(data.sub, { at: Date.now(), live });
    return live;
  });

/**
 * On rival.cx, /docs and /support move to their own subdomains, but only once those subdomains serve
 * the site themselves. Returns the full link to go to, or null to stay.
 */
export async function subdomainHome(sub: "docs" | "support", href: string): Promise<string | null> {
  const host = await hostName();
  if (host !== "rival.cx" && host !== "www.rival.cx") return null;
  const live = await getSubdomainLive({ data: { sub } });
  return live ? `https://${sub}.rival.cx${href}` : null;
}
