// Touch navigation for the whole site, on phones and tablets:
//
//   the bar      a short line at the bottom of the screen, like a phone's home indicator. Tap it or swipe
//                up on it and the page list opens. The header's menu button opens the same list.
//   the list     a panel under the header's menu button (above the bar on pages without the header):
//                MenuWall in site-shell.tsx. Tap outside it to close it.
//   the pages    swipe left or right anywhere on a page to move to the next or the previous one, in the
//                order the list shows them. A pill at the edge names where the swipe will take you.
//
// Nothing here replaces a button: every page is still reachable from the header and the list.
//
// Each drag is claimed (preventDefault) while it happens. Left to the browser, a quick one counts as
// a fling, and the tap that follows it within a second is swallowed.
import { shown } from "@/lib/premium-switch";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { MenuWall } from "@/components/site-shell";
import { useSiteMenu } from "@/lib/site-menu";

/** The pages a sideways swipe walks through, in order. */
const SWIPE_PAGES_ALL = [
  { to: "/", label: "Home" },
  { to: "/commands", label: "Commands" },
  { to: "/premium", label: "Premium" },
  { to: "/discover", label: "Discover" },
  { to: "/docs", label: "Docs" },
  { to: "/embed", label: "Embeds" },
  { to: "/changelog", label: "Changelog" },
  { to: "/leaderboards", label: "Leaderboards" },
  { to: "/status", label: "Status" },
  { to: "/dashboard", label: "Dashboard" },
] as const;
export const SWIPE_PAGES = shown(SWIPE_PAGES_ALL);

/** Which of those pages a path belongs to (/docs/music is Docs), or -1. */
export function pageIndex(pathname: string) {
  if (pathname === "/") return 0;
  return SWIPE_PAGES.findIndex((page, i) => i > 0 && (pathname === page.to || pathname.startsWith(`${page.to}/`)));
}

/**
 * Where a sideways swipe must not change the page: a server's dashboard (swipes move between its own
 * panels there), the docs and the support forum (a swipe opens and closes their own menu, and both
 * listeners would otherwise act on the same drag), and the pages where you are filling something in.
 */
const NO_PAGE_SWIPE = /^\/(dashboard\/[^/]+|docs(\/|$)|support(\/|$)|embed|studio\/|welcome)/;
const TOUCH_SCREEN = "(max-width: 1023px), (pointer: coarse)";
/** How close to the side of the screen a swipe may start. Nearer than this is the phone's own back gesture. */
export const SWIPE_EDGE = 20;
/** True while the page is pinched in: sideways drags move around the zoomed page then. */
const zoomedIn = () => (window.visualViewport?.scale ?? 1) > 1.02;

/**
 * True when a touch that starts on `target` belongs to something else: a field, a slider, a chart,
 * anything that scrolls sideways itself, or anything marked data-noswipe.
 */
export function swipeBlocked(target: EventTarget | null, stopAt: Element | null = null) {
  let el = target instanceof Element ? target : null;
  if (!el) return true;
  if (el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [data-noswipe], [role="slider"], [role="dialog"], canvas, video, audio, .recharts-wrapper')) return true;
  for (; el && el !== stopAt && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 2) {
      const flow = getComputedStyle(el).overflowX;
      if (flow === "auto" || flow === "scroll") return true;
    }
  }
  return false;
}

export function SwipeNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const [open, setOpen] = useSiteMenu();
  const bar = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const hintText = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  const isOpen = useRef(open);
  isOpen.current = open;
  const index = pageIndex(pathname);
  const swipes = index >= 0 && !NO_PAGE_SWIPE.test(pathname);

  // A new page closes the list.
  useEffect(() => setOpen(false), [pathname, setOpen]);

  // The bar: a tap opens the page list (the click below), and so does a swipe up on it.
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    let from: number | null = null;
    const start = (event: TouchEvent) => { from = event.touches.length === 1 && !isOpen.current ? event.touches[0]!.clientY : null; };
    const end = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      if (from !== null && touch && from - touch.clientY > 24) setOpen(true);
      from = null;
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchend", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchend", end);
    };
  }, [setOpen]);

  // Pages: a sideways swipe goes to the next or the previous one.
  useEffect(() => {
    if (!swipes) return;
    let from: { x: number; y: number; t: number } | null = null;
    let sideways = false;
    let dx = 0;
    const pill = () => hint.current;
    const clear = () => {
      from = null;
      sideways = false;
      dx = 0;
      const el = pill();
      if (!el) return;
      el.removeAttribute("data-on");
      el.removeAttribute("data-armed");
      el.style.transform = "";
    };
    const goal = () => SWIPE_PAGES[index + (dx < 0 ? 1 : -1)] ?? null;
    const armed = (elapsed: number) => Math.abs(dx) > 96 || (Math.abs(dx) > 44 && Math.abs(dx) / Math.max(elapsed, 1) > 0.55);
    const start = (event: TouchEvent) => {
      const touch = event.touches[0];
      const busy = isOpen.current || zoomedIn() || document.body.style.overflow === "hidden" || !window.matchMedia(TOUCH_SCREEN).matches;
      const free = touch && touch.clientX > SWIPE_EDGE && touch.clientX < window.innerWidth - SWIPE_EDGE;
      from = event.touches.length === 1 && touch && free && !busy && !swipeBlocked(event.target) ? { x: touch.clientX, y: touch.clientY, t: event.timeStamp } : null;
      sideways = false;
      dx = 0;
    };
    const move = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!from || !touch) return;
      if (event.touches.length !== 1) return clear();
      dx = touch.clientX - from.x;
      const dy = touch.clientY - from.y;
      if (!sideways) {
        // Decided on the first move the browser reports: after that it has started scrolling and the drag is its own.
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        // Scrolling the page, not swiping it.
        if (Math.abs(dx) < Math.abs(dy) * 1.7) return clear();
        sideways = true;
      }
      if (event.cancelable) event.preventDefault();
      const el = pill();
      const to = goal();
      if (!el) return;
      if (!to) {
        el.removeAttribute("data-on");
        return;
      }
      const side = dx < 0 ? "right" : "left";
      if (hintText.current) hintText.current.textContent = to.label;
      el.setAttribute("data-side", side);
      el.setAttribute("data-on", "");
      el.toggleAttribute("data-armed", armed(event.timeStamp - from.t));
      // Slides in from the edge with the finger, and stops once all of it shows.
      const shown = Math.min(Math.abs(dx) * 0.9, el.offsetWidth + 12);
      el.style.transform = side === "left" ? `translate(calc(-100% + ${shown}px), -50%)` : `translate(calc(100% - ${shown}px), -50%)`;
    };
    const end = (event: TouchEvent) => {
      if (!from || !sideways) return clear();
      const to = goal();
      const go = Boolean(to) && armed(event.timeStamp - from.t) && !window.getSelection()?.toString();
      const direction = dx < 0 ? "next" : "prev";
      clear();
      if (!go || !to) return;
      // The new page slides in from the side the swipe came from (see html[data-nav] in styles.css).
      document.documentElement.dataset["nav"] = direction;
      window.setTimeout(() => delete document.documentElement.dataset["nav"], 520);
      void navigate({ to: to.to });
    };
    document.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", end);
    document.addEventListener("touchcancel", clear);
    return () => {
      document.removeEventListener("touchstart", start);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", end);
      document.removeEventListener("touchcancel", clear);
      clear();
    };
  }, [swipes, index, navigate]);

  return (
    <>
      <MenuWall open={open} onClose={close} />
      <div
        ref={bar}
        className="sn-bar"
        role="button"
        tabIndex={0}
        aria-label="Open the page list"
        aria-controls="site-menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <i aria-hidden />
      </div>
      <div ref={hint} className="sn-hint" data-side="left" aria-hidden>
        <ChevronLeft className="sn-hint-prev" />
        <span ref={hintText} />
        <ChevronRight className="sn-hint-next" />
      </div>
    </>
  );
}
