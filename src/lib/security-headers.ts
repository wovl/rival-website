// The headers every reply from this site carries. Applied once, in src/server.ts, so pages, server
// functions and API routes all get them.
//
// What they do:
//   - nobody else's page can show this site inside a frame (clickjacking: a hidden dashboard under a fake button)
//   - injected markup cannot repoint the page's links (<base>), post a form to another site, or load a plugin
//   - browsers stick to https, never guess a file's type, and send other sites the origin only
//
// There is no script-src here on purpose. The framework writes inline scripts into every page, so a
// script rule needs a per-request nonce wired through the router, and a wrong one stops the whole site
// from loading. That is a change to make with the built site open in a browser, not blind.

const SITE = "rival.cx";
/** Lovable's editor shows the preview inside a frame, so the preview addresses allow the editor (and only it). */
const EDITOR_FRAMES = "https://lovable.dev https://*.lovable.dev https://*.gptengineer.app";
/** The addresses Lovable serves previews on. Every other address gets the strict rule. */
const PREVIEW_HOST = /(^|\.)(lovable\.app|lovableproject\.com|lovableproject-dev\.com|gpt-eng\.com|gptengineer\.run)$|^localhost$|^127\.0\.0\.1$/;

const hostOf = (request: Request) => (request.headers.get("x-forwarded-host") ?? new URL(request.url).host).split(",")[0]!.trim().toLowerCase().split(":")[0]!;

export function securityHeaders(request: Request): Record<string, string> {
  const host = hostOf(request);
  const live = !PREVIEW_HOST.test(host);
  const https = (request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "")) === "https";
  const csp = [
    "base-uri 'self'",
    "object-src 'none'",
    // Log out is the only form that leaves the page; it lands on this site or one of its subdomains.
    `form-action 'self' https://${SITE} https://*.${SITE}`,
    `frame-ancestors 'self'${live ? "" : ` ${EDITOR_FRAMES}`}`,
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
  return {
    "content-security-policy": csp,
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "cross-origin-opener-policy": "same-origin-allow-popups",
    "x-permitted-cross-domain-policies": "none",
    "permissions-policy": "camera=(), microphone=(), geolocation=(), usb=(), serial=(), bluetooth=(), midi=(), browsing-topics=()",
    ...(live ? { "x-frame-options": "SAMEORIGIN" } : {}),
    // One year, this host only: a subdomain that is not on https yet keeps working.
    ...(https ? { "strict-transport-security": "max-age=31536000" } : {}),
  };
}

/** `response` with the headers above. A header the route set itself is kept. */
export function withSecurityHeaders(request: Request, response: Response): Response {
  if (response.status === 101) return response;
  const wanted = securityHeaders(request);
  const apply = (headers: Headers) => { for (const [name, value] of Object.entries(wanted)) if (!headers.has(name)) headers.set(name, value); };
  try {
    apply(response.headers);
    return response;
  } catch {
    // Some replies (a redirect made by the platform, a proxied fetch) have headers that can't be changed.
    const headers = new Headers(response.headers);
    apply(headers);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }
}
