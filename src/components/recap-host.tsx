/**
 * Where the recap is mounted and opened from (the story itself is recap.tsx, fetched only when it is first opened).
 *
 * RecapHost sits once in the public pages' frame (__root.tsx). It opens the story:
 *   - when someone taps the homepage's card (RecapCard);
 *   - by itself on a browser's first visit to the homepage, a moment after the page has drawn (hesis, 2026-12-05:
 *     "make it so it shows in the homepage and for users who first go on the website"). Once per browser
 *     (localStorage rival:recap-seen); nothing plays until Play is tapped;
 *   - from a link ending in ?recap=1 (what Share hands out, and where "Log in to see yours" comes back to).
 */
import { lazy, Suspense, useEffect } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { ERAS } from "@/data/recap";
import { sessionQuery } from "@/lib/queries";
import { setRecap, useRecap } from "@/lib/recap-store";
import { CLIENT_ID, fmt } from "@/lib/site";

const Story = lazy(() => import("@/components/recap"));
const BORN = Number((BigInt(CLIENT_ID) >> 22n) + 1420070400000n);

export function RecapHost() {
  const [open, setOpen] = useRecap();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    if (pathname !== "/") return;
    if (new URLSearchParams(window.location.search).has("recap")) { setOpen(true); return; }
    let first = false;
    try { first = !localStorage.getItem("rival:recap-seen"); } catch { /* private mode: never opens by itself */ }
    if (!first) return;
    const timer = setTimeout(() => setOpen(true), 1500);
    return () => clearTimeout(timer);
  }, [pathname, setOpen]);
  useEffect(() => {
    if (!open) return;
    try { localStorage.setItem("rival:recap-seen", "1"); } catch { /* private mode */ }
  }, [open]);
  // Leaving the page (a button inside the story) closes it.
  useEffect(() => () => setOpen(false), [pathname, setOpen]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(<Suspense fallback={<div className="rc" aria-busy="true" />}><Story onClose={() => setOpen(false)} /></Suspense>, document.body);
}

/** The homepage's way in: a wide card with the story's colours moving behind it. */
export function RecapCard({ servers }: { servers: number | null }) {
  const { data: session } = useQuery(sessionQuery);
  const days = Math.max(1, Math.floor((Date.now() - BORN) / 86_400_000));
  return (
    <button type="button" className="rc-home" onClick={() => setRecap(true)}>
      <span className="rc-home-bg" aria-hidden><i /><i /></span>
      <span className="rc-home-text">
        <small className="rc-w">rival Recap</small>
        <b className="rc-w">{session ? "Your recap is ready" : "The story so far"}</b>
        <span suppressHydrationWarning>{fmt(days)} days{servers !== null ? ` · ${fmt(servers)} servers` : ""} · {ERAS.length} looks</span>
      </span>
      <span className="rc-home-play"><Play aria-hidden fill="currentColor" /></span>
    </button>
  );
}
