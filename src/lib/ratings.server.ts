// Server-only. "How is rival working for you?": one 1-to-5 rating per Discord account (or, without a
// login, per browser: see RATER below), the count and the average.
//
// Since 2026-11-23 the reviews are kept by the bot, in its own database, and this file only asks the bot:
// the summary from its public /api/public/ratings, and a person's own rating through /api/ratings, signed
// for that person the same way as every dashboard request (bot-sign.server.ts). They used to be kept in
// this site's database (table site_ratings), and on the published site every save failed with
// "404 PGRST205": the database the published site talks to did not have the table, and the one reachable
// for fixing it was not that database. The bot's database is the one every rival feature already uses.

/** `offline`: the bot couldn't be reached and nothing was known yet, so the count is unknown (not zero). */
export type RatingSummary = { count: number; average: number | null; spread: [number, number, number, number, number]; offline?: boolean };

const EMPTY: RatingSummary = { count: 0, average: null, spread: [0, 0, 0, 0, 0] };
let summary: { at: number; data: RatingSummary } | null = null;
/** After a write, the next read asks the bot again. */
export const forget = () => { summary = null; };

const whole = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
/** What the bot sent, checked field by field: nothing it says is passed on unread. */
function shape(body: unknown): RatingSummary | null {
  if (!body || typeof body !== "object") return null;
  const b = body as { count?: unknown; average?: unknown; spread?: unknown };
  if (!Array.isArray(b.spread) || b.spread.length !== 5) return null;
  const spread = b.spread.map(whole) as RatingSummary["spread"];
  const count = spread.reduce((a, c) => a + c, 0);
  const average = count && typeof b.average === "number" && b.average >= 1 && b.average <= 5 ? Math.round(b.average * 10) / 10 : null;
  return { count, average, spread };
}

async function bot() {
  const { botBase } = await import("./bot-base.server");
  const base = await botBase();
  return base ? base.replace(/\/+$/, "") : null;
}

/**
 * Who the site signs as when it saves a rating for someone without a Discord login (19:17 on 2026-11-23:
 * hesis wanted anyone to be able to rate). Not a real account; the bot's /api/ratings/rater only answers it.
 * Change it together with RATER_SIGNER in the bot's modules/dashboard/server.js.
 */
const RATER_SIGNER = { id: "10000000000000000", name: "rival.cx" };
/** A rater without a login: "w" and 19 hex characters, kept in the browser's `rater` cookie. */
export const RATER = /^w[0-9a-f]{19}$/;
export const newRater = () => "w" + Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 19);

/** The connection someone rates from, as a keyed hash: the bot limits new raters per connection without ever seeing the address. */
export async function placeOf(address: string) {
  const { secret } = await import("./secrets.server");
  const key = (await secret("BOT_API_SECRET")) ?? "bounty";
  const mac = await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", new TextEncoder().encode(`rater:${key}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), new TextEncoder().encode(address));
  return Array.from(new Uint8Array(mac).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** A request to the bot signed for one logged-in person. */
async function signed(user: { id: string; name: string }, method: "GET" | "PUT", path: string, body?: string) {
  const [base, { secret }, { botHeaders }] = await Promise.all([bot(), import("./secrets.server"), import("./bot-sign.server")]);
  const key = await secret("BOT_API_SECRET");
  if (!base || !key) return null;
  const to = new URL(base + path);
  return fetch(to, {
    method,
    headers: { ...(body ? { "content-type": "application/json" } : {}), ...(await botHeaders(key, { user: user.id, name: user.name, method, target: to.pathname + to.search, body: body ?? null })) },
    ...(body ? { body } : {}),
    signal: AbortSignal.timeout(6_000),
  });
}

/** How many have rated, the average, and how many gave each number of stars. Kept for 20 seconds. */
export async function readSummary(): Promise<RatingSummary> {
  if (summary && Date.now() - summary.at < 20_000) return summary.data;
  try {
    const base = await bot();
    if (!base) return summary?.data ?? { ...EMPTY, offline: true };
    const res = await fetch(`${base}/api/public/ratings`, { signal: AbortSignal.timeout(4_000) });
    const data = res.ok ? shape(await res.json()) : null;
    if (!data) throw new Error(`the bot answered ${res.status}`);
    summary = { at: Date.now(), data };
    return data;
  } catch (error) {
    console.error("[ratings] summary failed", error instanceof Error ? error.message : error);
    // Never "no reviews yet" just because the bot is restarting: say the count is unknown, and ask again soon.
    return summary?.data ?? { ...EMPTY, offline: true };
  }
}

/** This account's (or this browser's) own rating, or null. */
export async function readOwn(who: { user: { id: string; name: string } } | { rater: string }): Promise<{ stars: number } | null> {
  if ("user" in who ? !/^\d{17,20}$/.test(who.user.id) : !RATER.test(who.rater)) return null;
  try {
    const res = "user" in who
      ? await signed(who.user, "GET", "/api/ratings/mine")
      : await signed(RATER_SIGNER, "GET", `/api/ratings/rater?rater=${who.rater}`);
    if (!res?.ok) return null;
    const stars = ((await res.json()) as { stars?: unknown }).stars;
    return typeof stars === "number" && Number.isInteger(stars) && stars >= 1 && stars <= 5 ? { stars } : null;
  } catch {
    return null;
  }
}

/** Save (or change) one account's or one browser's rating. Gives back the new count and average. */
export async function saveRating(who: { user: { id: string; name: string } } | { rater: string; place: string }, stars: number): Promise<RatingSummary> {
  // The bot restarts for a few seconds when it updates itself: a save that can't reach it is tried again
  // twice, a little later each time, before the person is told (each try is signed afresh).
  let res: Response | null = null;
  for (let attempt = 0; ; attempt += 1) {
    try {
      res = "user" in who
        ? await signed(who.user, "PUT", "/api/ratings", JSON.stringify({ stars }))
        : await signed(RATER_SIGNER, "PUT", "/api/ratings/rater", JSON.stringify({ stars, rater: who.rater, place: who.place }));
      if (res && res.status >= 502 && res.status <= 504 && attempt < 2) throw new Error(`the bot answered ${res.status}`);
      break;
    } catch (error) {
      console.error("[ratings] save failed", attempt + 1, error instanceof Error ? error.message : error);
      if (attempt >= 2) throw new Error("rival is restarting, so that wasn't saved. Try again in a few seconds.");
      await new Promise((done) => setTimeout(done, 2_500 * (attempt + 1)));
    }
  }
  if (!res) throw new Error("Reviews aren't set up on this site yet.");
  if (!res.ok) {
    // Logged in full for whoever looks; the person sees only the status, never anything about the request.
    console.error("[ratings] save failed", res.status, (await res.clone().text().catch(() => "")).slice(0, 300));
    if (res.status === 429) {
      const said = await res.clone().json().then((b: { error?: unknown }) => (typeof b.error === "string" ? b.error.slice(0, 200) : null)).catch(() => null);
      throw new Error(said ?? "A lot of people are rating right now. Try again in a little while.");
    }
    throw new Error(res.status === 404 ? "rival is updating and can't take reviews for a minute. Try again shortly." : `Couldn't save that (${res.status}). Try again in a moment.`);
  }
  const data = shape(await res.json().catch(() => null));
  forget();
  if (data) { summary = { at: Date.now(), data }; return data; }
  return readSummary();
}
