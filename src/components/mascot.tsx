/**
 * rival's cat on the homepage (hesis, 22:17 on 2026-11-25: "use the right one as a website mascot… make it like it's
 * talking"). It sits in the bottom corner and talks: a speech bubble types out a line and the cat bobs a little
 * (quicker while it talks). A tap on the cat skips to the next line; the × puts it away for the rest of the visit.
 * With reduced motion the lines show whole and nothing moves.
 *
 * Since 2026-11-27 it is the same cat as the logo (the one in sunglasses, public/images/brand/bounty-cat.png?v=4), so the
 * site shows one cat. The old drawing's blinking eyelids and moving mouth went with it: this cat's eyes are behind
 * its sunglasses and its mouth is part of the drawing.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { INVITE_URL, SUPPORT_URL } from "@/lib/site";

type Line = { text: string; link?: { href: string; label: string; external?: boolean }; qr?: boolean };
const LINES: Line[] = [
  // hesis, 2026-12-02: the first line shows the support server's QR code (it opens discord.gg/rivalbot) to scan.
  { text: "Scan me to join the support server.", qr: true },
  { text: "rival does moderation, security, music, tickets, levels and a lot more.", link: { href: "/commands", label: "See every command" } },
  { text: "You can set everything up from the dashboard, no commands needed.", link: { href: "/dashboard", label: "Open the dashboard" } },
  { text: "Adding me to your server is free.", link: { href: INVITE_URL, label: "Add rival", external: true } },
  { text: "Stuck on something? The support server is one click away.", link: { href: SUPPORT_URL, label: "Join support", external: true } },
];
const KEY = "bounty:mascot-hidden";
const TYPE_MS = 32;
const HOLD_MS = 5200;

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * The cat as rival's logo (top left of every public page, hesis 22:47 on 2026-11-25: "put the cat in the top
 * left"). The same drawing, blinking every few seconds (not with reduced motion).
 */
/**
 * rival's logo since 2026-11-27: the bot's new Discord picture (the cat sitting in sunglasses and a tie), cut out of
 * its background as a PNG (public/images/brand/bounty-cat.png?v=4, 350 x 369). It no longer blinks: the eyes are behind
 * the sunglasses. The talking mascot below keeps the older sitting cat.
 */
export function CatMark({ className }: { className?: string }) {
  return (
    <span className={className ? `ms-mark ${className}` : "ms-mark"} aria-hidden>
      <img src="/images/brand/bounty-cat-cool.png?v=4" alt="" width={414} height={439} draggable={false} />
    </span>
  );
}

export function Mascot() {
  const [shown, setShown] = useState(false);
  const [line, setLine] = useState(0);
  const [typed, setTyped] = useState(0);
  // On a phone the bubble says one line and then goes away (it covered what people were reading); a tap on the cat
  // brings the next line for a moment.
  const [bubble, setBubble] = useState(true);
  const phone = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  // Only in the browser, after a moment, and not if it was put away earlier in this visit.
  useEffect(() => {
    let hidden = false;
    try { hidden = sessionStorage.getItem(KEY) === "1"; } catch { /* storage can be off */ }
    if (hidden) return;
    phone.current = window.innerWidth < 640;
    // On a phone the cat would sit on the hero's buttons, so it waits until the hero has been scrolled past.
    if (window.innerWidth < 640) {
      const on = () => { if (window.scrollY > window.innerHeight * 0.8) { setShown(true); window.removeEventListener("scroll", on); } };
      window.addEventListener("scroll", on, { passive: true });
      return () => window.removeEventListener("scroll", on);
    }
    const t = window.setTimeout(() => setShown(true), 1400);
    return () => window.clearTimeout(t);
  }, []);

  const text = LINES[line]!.text;
  const talking = shown && bubble && typed < text.length;

  // Type the line, hold it, then the next one.
  useEffect(() => {
    if (!shown) return;
    if (reducedMotion()) {
      setTyped(text.length);
      timer.current = window.setTimeout(() => { setLine((n) => (n + 1) % LINES.length); }, HOLD_MS + 2000);
      return () => window.clearTimeout(timer.current);
    }
    if (typed < text.length) {
      timer.current = window.setTimeout(() => setTyped((n) => n + 1), text[typed] === " " ? TYPE_MS / 2 : TYPE_MS);
    } else if (bubble) {
      const hold = LINES[line]!.qr ? HOLD_MS * 2 : HOLD_MS;
      timer.current = window.setTimeout(() => {
        if (phone.current) { setBubble(false); return; }
        setLine((n) => (n + 1) % LINES.length); setTyped(0);
      }, hold);
    }
    return () => window.clearTimeout(timer.current);
  }, [shown, typed, text, bubble, line]);

  const next = useCallback(() => { setBubble(true); setLine((n) => (n + 1) % LINES.length); setTyped(0); }, []);
  const hide = useCallback(() => {
    setShown(false);
    try { sessionStorage.setItem(KEY, "1"); } catch { /* fine */ }
  }, []);

  if (!shown) return null;
  const current = LINES[line]!;
  return (
    <aside className="ms" aria-label="rival's cat">
      <div className="ms-bubble" role="status" aria-live="polite" hidden={!bubble}>
        <button type="button" className="ms-close" aria-label="Hide the cat" onClick={hide}><X /></button>
        <p>{text.slice(0, typed)}<span className="ms-caret" data-on={talking || undefined} aria-hidden /></p>
        {current.qr && typed >= text.length && (
          <a className="ms-qr" href={SUPPORT_URL} target="_blank" rel="noreferrer" aria-label="rival's support server (QR code for discord.gg/rivalbot)">
            <img src="/images/brand/support-qr.png?v=3" alt="QR code for rival's support server" width={360} height={360} />
          </a>
        )}
        {current.link && typed >= text.length && (
          current.link.external
            ? <a className="ms-link" href={current.link.href} target="_blank" rel="noreferrer">{current.link.label}</a>
            : <a className="ms-link" href={current.link.href}>{current.link.label}</a>
        )}
      </div>
      <button type="button" className="ms-cat" data-talking={talking || undefined} onClick={next} aria-label="Next thing the cat says">
        <img src="/images/brand/cat-wave.png?v=1" alt="" width={480} height={638} />
      </button>
    </aside>
  );
}
