// Server-only. The checks every API route and server function shares: where a request came from,
// how often one person may ask, and whether an upload is really the picture it says it is.

/** The addresses this site answers on. Subdomains share one login (see sharedDomain in session.server.ts). */
const SITE_HOSTS = new Set(["rival.cx", "www.rival.cx", "docs.rival.cx", "support.rival.cx"]);

const hostOf = (request: Request) => (request.headers.get("x-forwarded-host") ?? new URL(request.url).host).split(",")[0]!.trim().toLowerCase();

/**
 * For requests that change something. True when the request was made by one of our own pages (or by
 * something that is not a browser, which carries nobody's login). False when another website made a
 * visitor's browser send it: that is the only way a stranger can act with someone else's login.
 *
 * Server functions get the same protection from Start's CSRF middleware (src/start.ts); this is for
 * the plain API routes, which that middleware does not cover.
 */
export function fromOurPages(request: Request): boolean {
  // The browser's own word for where the request started. A page cannot set or fake this header.
  const where = request.headers.get("sec-fetch-site");
  if (where === "same-origin") return true;
  if (where === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (origin === null) return true;
  try {
    const from = new URL(origin).host.toLowerCase();
    return from === hostOf(request) || SITE_HOSTS.has(from);
  } catch {
    // "null" (a sandboxed frame) and anything else that is not an address.
    return false;
  }
}

/** The answer for a request that fails the check above. */
export const notFromOurPages = () => Response.json({ error: "That request didn't come from rival's own pages." }, { status: 403 });

// ---------------------------------------------------------------- how often

const buckets = new Map<string, { n: number; until: number }>();

/**
 * At most `max` calls per `ms` for one key (a Discord ID, or an address for someone not logged in).
 * Counted in this server instance's memory, so it is a brake on one person hammering a button or a
 * script, not an exact quota: the database-backed limits (support posts, shared embeds, uploads)
 * are the ones that hold across instances.
 */
export function allow(key: string, max: number, ms: number): boolean {
  const now = Date.now();
  if (buckets.size > 5000) for (const [k, b] of buckets) if (b.until < now) buckets.delete(k);
  const b = buckets.get(key);
  if (!b || b.until < now) {
    buckets.set(key, { n: 1, until: now + ms });
    return true;
  }
  b.n += 1;
  return b.n <= max;
}

/** Throws the message people see when they are going too fast. */
export function slowDown(key: string, max: number, ms: number) {
  if (!allow(key, max, ms)) throw new Error("You're doing that a lot. Give it a minute and try again.");
}

/** Who to count a visitor without a login as: their address as the host reports it. */
export function visitor(request: Request): string {
  return (request.headers.get("cf-connecting-ip") ?? request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim().slice(0, 64);
}

// ---------------------------------------------------------------- uploads

/** What the first bytes of a file say it is, whatever its name or declared type claims. */
export function sniffImage(bytes: Uint8Array): "image/png" | "image/jpeg" | "image/gif" | "image/webp" | null {
  const starts = (...sig: number[]) => sig.every((v, i) => bytes[i] === v);
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x47, 0x49, 0x46, 0x38) && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) return "image/gif";
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return null;
}

/**
 * Where support screenshots live: our own storage, as full addresses ending in a slash. The server and
 * the browser can know that storage by two different addresses, so both count.
 */
export function uploadBases(): string[] {
  const urls = [process.env["SUPABASE_URL"], process.env["VITE_SUPABASE_URL"], import.meta.env["VITE_SUPABASE_URL"] as string | undefined];
  return [...new Set(urls.flatMap((u) => (u && /^https?:\/\//.test(u) ? [`${u.replace(/\/+$/, "")}/storage/v1/object/public/support-uploads/`] : [])))];
}

/**
 * True when `url` is a screenshot this site stored for `ownerId`: our own storage address, then that
 * person's folder, then a file name the upload function could have made. Anything else (another
 * site's picture, someone else's upload, a link that is not a picture at all) is refused.
 */
export function ownUpload(url: string, ownerId: string): boolean {
  if (!/^\d{17,20}$/.test(ownerId)) return false;
  const base = uploadBases().find((b) => url.startsWith(b));
  if (!base) return false;
  return new RegExp(`^${ownerId}/[a-z0-9]{1,16}-[a-f0-9]{8}\\.(png|jpg|gif|webp)$`).test(url.slice(base.length));
}
