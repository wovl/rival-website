import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

/**
 * Site-wide motion (hesis, 19:35 on 2026-12-03, with a recording of stain.app: "make it all really smooth… page changes
 * like that are tough"). Two small things, mounted once in __root.tsx:
 *
 *  - Leaving a page: when the address is about to change, html gets data-leaving, which softly blurs and fades the
 *    page that is going (0.2s, "SHINE AND LIGHTS" in styles.css); the new page then comes in through .page-transition's
 *    own blur-in. Only the path counts (a ?tab= change or a #section doesn't fade the page), and the mark is always
 *    taken off again, even if the change is cancelled.
 *  - The light on cards: on a computer, a soft light follows the pointer across whichever card it is over
 *    (--mx / --my on that card, read by the .sh-lit rules). Phones have no pointer to follow, so nothing runs there.
 *
 * Nothing here runs with reduced motion.
 */
const CARDS = ".gx-card, .nx-card, .ig-card-wb, .rw-owner, .rw-rate, .rw-card, .hp-plan, .gx-closing, .lbp-card, .cmx-row, .ss-card, .cp-card, .dv-card, .fl-card";

export function SiteMotion() {
  const router = useRouter();
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm) return;
    const html = document.documentElement;
    let timer = 0;
    const clear = () => { window.clearTimeout(timer); html.removeAttribute("data-leaving"); };
    const offBefore = router.subscribe("onBeforeNavigate", (e) => {
      if (e.fromLocation && e.fromLocation.pathname === e.toLocation.pathname) return;
      if (e.toLocation.pathname.startsWith("/dashboard/") && e.fromLocation?.pathname.startsWith("/dashboard/")) return;
      html.setAttribute("data-leaving", "");
      // A slow page shouldn't sit blurred: the bar across the top takes over after this.
      timer = window.setTimeout(clear, 450);
    });
    const offDone = router.subscribe("onResolved", clear);
    return () => { offBefore(); offDone(); clear(); };
  }, [router]);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let lit: HTMLElement | null = null;
    let frame = 0;
    let last: PointerEvent | null = null;
    const paint = () => {
      frame = 0;
      const e = last;
      if (!e) return;
      const card = (e.target instanceof Element ? e.target.closest(CARDS) : null) as HTMLElement | null;
      if (lit && lit !== card) lit.removeAttribute("data-lit");
      lit = card;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${Math.round(e.clientX - r.left)}px`);
      card.style.setProperty("--my", `${Math.round(e.clientY - r.top)}px`);
      card.setAttribute("data-lit", "");
    };
    const move = (e: PointerEvent) => { last = e; if (!frame) frame = requestAnimationFrame(paint); };
    const out = () => { if (lit) lit.removeAttribute("data-lit"); lit = null; };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", out);
    return () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", out); if (frame) cancelAnimationFrame(frame); out(); };
  }, []);
  return null;
}
