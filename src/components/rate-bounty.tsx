// Reviews of bounty: five stars from each Discord account, how many reviews there are, and their average.
// That is all (hesis, 16:45 on 2026-11-23: "remove the reviews chat and everything, just have a review, a how
// many reviews there have been and an average rating"): no written reasons, no list of what people said,
// nothing to delete. Picking a star saves it; picking another changes it.
//
//   RateBounty   the card, above the corner dock (the pill that also holds the music button). It opens from
//                the dock's feedback button, from any RateChip, and by itself once, the first time someone
//                is on the homepage (remembered in localStorage, so never again on that browser). Anyone can
//                rate, logged in or not (19:17 on 2026-11-23); an old /?rate=N link still opens it on that star.
//   RateChip     a button with the live average and review count, or "Rate rival" before anyone has.
//   feedback     open / close / toggle, for the dock; useFeedbackOpen tells the music player when the card
//                is up, so the two never open on top of each other.
//
// One review per Discord account, or per browser without a login (src/lib/ratings.functions.ts). Nothing here is invented: with no reviews
// it says so. Styles: "rb-".
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getRatingState, rateBounty, type RatingState } from "@/lib/ratings.functions";
import { cn } from "@/lib/utils";

const SEEN = "bounty:rate-seen";
// While the bot can't be reached (it restarts for a few seconds when it updates) the count is asked for again every 5 seconds.
const stateQuery = queryOptions({ queryKey: ["rating-state"], queryFn: () => getRatingState(), staleTime: 30_000, refetchInterval: (q) => (q.state.data?.offline ? 5_000 : false) });

// Whether the card is open, shared by the card and every button that opens it.
let shown = false;
const listeners = new Set<() => void>();
const setShown = (next: boolean) => { shown = next; for (const tell of listeners) tell(); };
const subscribe = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };
const useShown = () => useSyncExternalStore(subscribe, () => shown, () => false);
export const feedback = { open: () => setShown(true), close: () => setShown(false), toggle: () => setShown(!shown) };
export const useFeedbackOpen = useShown;

const reviews = (n: number) => `${n.toLocaleString()} ${n === 1 ? "review" : "reviews"}`;
const starsOf = (n: number) => `${n} ${n === 1 ? "star" : "stars"}`;

/** The button that opens the card: the average and the count, read live. */
export function RateChip({ className }: { className?: string }) {
  const { data } = useQuery(stateQuery);
  return (
    <button type="button" className={cn("rb-chip", className)} onClick={() => setShown(true)}>
      <Star aria-hidden />
      {data?.average != null ? <><b>{data.average.toFixed(1)}</b> from {reviews(data.count)}</> : "Rate rival"}
    </button>
  );
}

/**
 * The rating as a card under the homepage's reviews (18:02 on 2026-11-23, with the owner's note: "update
 * this, it's outdated"): the average large, its stars, how many reviews, and the button that opens the star
 * card. With no ratings it says so. `children` are any other buttons to sit beside that one.
 */
export function RateSummary({ children }: { children?: React.ReactNode }) {
  const { data } = useQuery(stateQuery);
  const average = data?.average ?? null;
  return (
    <div className="rw-rate">
      <div className="rw-rate-score">
        {average != null && data ? (
          <>
            <b className="tabular-nums">{average.toFixed(1)}</b>
            <div>
              <span className="rw-stars" role="img" aria-label={`${average.toFixed(1)} out of 5`}>
                {[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ "--f": `${Math.max(0, Math.min(1, average - i)) * 100}%` } as React.CSSProperties}><Star aria-hidden /><Star aria-hidden /></span>)}
              </span>
              <p>from {reviews(data.count)}</p>
            </div>
          </>
        ) : data?.offline || !data ? (
          <div><p className="rw-rate-none">Loading ratings…</p><p>Reading them from rival.</p></div>
        ) : (
          <div><p className="rw-rate-none">No ratings yet</p><p>Be the first to rate rival.</p></div>
        )}
      </div>
      <div className="rw-rate-actions">
        <button type="button" className="hz-btn hz-btn-main rw-btn" onClick={() => setShown(true)}><Star aria-hidden />{data?.mine ? "Change your rating" : "Rate rival"}</button>
        {children}
      </div>
    </div>
  );
}

/** `auto`: this is the homepage, where the card may come up by itself the first time. `quiet`: a page with its own frame (dashboard, docs), where it stays away. */
export function RateBounty({ auto, quiet }: { auto: boolean; quiet: boolean }) {
  const open = useShown();
  const queryClient = useQueryClient();
  const { data } = useQuery(stateQuery);
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  // A star from an old /?rate=N link, saved once the card knows where it stands.
  const [waiting, setWaiting] = useState(0);
  const send = useMutation({
    mutationFn: (n: number) => rateBounty({ data: { stars: n } }),
    // The answer carries the new count and average, so the card is right at once.
    onSuccess: (out, n) => {
      queryClient.setQueryData<RatingState>(["rating-state"], (had) => ({ signedIn: had?.signedIn ?? false, offline: false, count: out.count, average: out.average, spread: out.spread, mine: { stars: n } }));
      void queryClient.invalidateQueries({ queryKey: ["rating-state"] });
    },
  });

  useEffect(() => { if (quiet) setShown(false); }, [quiet]);
  // The first time someone is on the homepage it comes up by itself, a few seconds in. Coming back from the login (/?rate=4) opens it on that star.
  useEffect(() => {
    const back = Number(new URLSearchParams(window.location.search).get("rate"));
    if (back >= 1 && back <= 5) {
      setStars(back);
      setWaiting(back);
      setShown(true);
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.hash);
      return;
    }
    let seen = true;
    try { seen = Boolean(window.localStorage.getItem(SEEN)); } catch { /* private mode: leave it closed */ }
    if (seen || !auto) return;
    const timer = setTimeout(() => {
      try { window.localStorage.setItem(SEEN, "1"); } catch { /* it just shows again next time */ }
      setShown(true);
    }, 6_000);
    return () => clearTimeout(timer);
  }, [auto]);
  useEffect(() => {
    if (!waiting || !data) return;
    setWaiting(0);
    send.mutate(waiting);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, data]);
  // Someone who has already rated sees their own stars when it opens.
  useEffect(() => { if (open && data?.mine && !stars) setStars(data.mine.stars); }, [open, data?.mine, stars]);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setShown(false); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open]);

  if (!open || quiet) return null;
  const pick = (n: number) => {
    setStars(n);
    send.reset();
    send.mutate(n);
  };
  const lit = hover || stars;
  const saved = send.isSuccess ? stars : data?.mine?.stars ?? 0;
  return (
    <aside className="rb" role="dialog" aria-label="Rate rival">
      <button type="button" className="rb-x" aria-label="Close" onClick={() => setShown(false)}><X /></button>
      <p className="rb-title">{send.isSuccess ? "Thanks for rating rival" : "How is rival working for you?"}</p>
      <div className="rb-pick" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={starsOf(n)} data-on={n <= lit || undefined} disabled={send.isPending}
            onMouseEnter={() => setHover(n)} onFocus={() => setHover(n)} onBlur={() => setHover(0)} onClick={() => pick(n)}><Star /></button>
        ))}
      </div>

      {send.isError ? (
        <p className="rb-bad rb-why" role="alert">{(send.error as Error).message} Pick a star to try again.</p>
      ) : send.isPending ? (
        <p className="rb-dim rb-why">Saving…</p>
      ) : saved ? (
        <p className="rb-dim rb-why">You gave rival {starsOf(saved)}. Pick a different star any time to change it.</p>
      ) : null}

      <div className="rb-foot">
        <p className="rb-count">
          {data ? (data.offline ? "Loading the reviews…" : data.average != null ? <><b>{data.average.toFixed(1)}</b> average<i aria-hidden />{reviews(data.count)}</> : "No reviews yet. Be the first.") : " "}
        </p>
        <button type="button" className="rb-btn" onClick={() => setShown(false)}>Close</button>
      </div>
    </aside>
  );
}
