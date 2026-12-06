// "How is bounty working for you?" (src/components/rate-bounty.tsx). Anyone can read how many reviews
// there are and their average, and anyone can leave one (no login since 19:17 on 2026-11-23), which they
// can change by picking a different star. Since 2026-11-23 that is all there is: no written reasons, no list
// of what people said, nothing to delete (hesis: "just have a review, how many reviews there have been
// and an average rating").
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import type { RatingSummary } from "./ratings.server";

export type { RatingSummary };
export type RatingState = RatingSummary & { signedIn: boolean; mine: { stars: number } | null };

async function who() {
  const { readCookie, verify } = await import("./session.server");
  return verify<import("./session.server").Session>(readCookie(getRequest(), "session"));
}
/** This browser's rater id, from its `rater` cookie, or null. */
async function raterOf() {
  const { readCookie } = await import("./session.server");
  const { RATER } = await import("./ratings.server");
  const id = readCookie(getRequest(), "rater");
  return id && RATER.test(id) ? id : null;
}
const person = (user: { id: string; username: string; global_name?: string | null }) => ({ id: user.id, name: (user.global_name || user.username).slice(0, 64) });

/** The count and average, and the viewer's own rating when they are logged in. */
export const getRatingState = createServerFn({ method: "GET" }).handler(async (): Promise<RatingState> => {
  const { readSummary, readOwn } = await import("./ratings.server");
  const session = await who();
  const rater = session ? null : await raterOf();
  const [summary, mine] = await Promise.all([readSummary(), session ? readOwn({ user: person(session.user) }) : rater ? readOwn({ rater }) : null]);
  return { ...summary, signedIn: Boolean(session), mine: mine ? { stars: mine.stars } : null };
});

/**
 * Rate rival, or change your rating: a number of stars, nothing else. No login needed (19:17 on
 * 2026-11-23, hesis: "make it so anyone can use the review thing, no log in with discord stuff"):
 * logged in, it is one rating per Discord account as before; logged out, one per browser, remembered by
 * a random id in the `rater` cookie (a year), with the bot limiting new raters per connection and per
 * hour, since without a login nothing proves who someone is.
 */
export const rateBounty = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ stars: z.number().int().min(1).max(5) }).parse(d))
  .handler(async ({ data }) => {
    const session = await who();
    const request = getRequest();
    const { slowDown, visitor } = await import("./security.server");
    const { saveRating, newRater, placeOf } = await import("./ratings.server");
    setResponseHeader("Cache-Control", "no-store");
    if (session) {
      slowDown(`rate:${session.user.id}`, 6, 60_000);
      // The new count and average come straight back from the save, so the card shows them without asking again.
      return { ok: true as const, ...(await saveRating({ user: person(session.user) }, data.stars)) };
    }
    slowDown(`rate:${visitor(request)}`, 6, 60_000);
    let rater = await raterOf();
    if (!rater) {
      rater = newRater();
      const { cookie, sharedDomain } = await import("./session.server");
      setResponseHeader("Set-Cookie", cookie("rater", rater, 365 * 86_400, sharedDomain(request)));
    }
    return { ok: true as const, ...(await saveRating({ rater, place: await placeOf(visitor(request)) }, data.stars)) };
  });
