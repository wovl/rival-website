// The public pages' building blocks since 2026-11-22 (nx-* styles at the end of styles.css): a centred
// page top, stat cards, plan cards, a list of questions that open one at a time, and the closing card.
// hesis asked for the whole site to take the feel of a recording he sent (a floating bar, a soft glow of
// the theme colour on near-black, centred headings, stacked rounded cards). The feel is taken; the
// layout details, words and data are rival's own.
import { Check, ChevronDown, ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Reveal } from "@/components/reveal";
import { fmt } from "@/lib/site";
import { cn } from "@/lib/utils";

/** The top of a page: one centred heading, a grey line under it, and its buttons. */
export function Top({ title, lead, children, className, small = false }: { title: ReactNode; lead?: ReactNode; children?: ReactNode; className?: string; small?: boolean }) {
  return (
    <header className={cn("nx-top", small && "nx-top-small", className)}>
      <h1 className="nx-h1">{title}</h1>
      {lead && <p className="nx-lead">{lead}</p>}
      {children && <div className="nx-actions">{children}</div>}
    </header>
  );
}

/**
 * A section of a public page. The whole section fades up as one block as it comes onto the screen
 * (.nx-fade over Reveal: visible as the server sends it, so nothing depends on the script to show),
 * rather than each card on its own.
 */
export function Section({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return <Reveal as="section" className={cn("nx-section nx-fade", className)} {...(id ? { id } : {})}>{children}</Reveal>;
}

/** A section's centred heading. `accent` is the part in the theme colour. */
export function Head({ title, accent, lead, id, icon: Icon }: { title: ReactNode; accent?: ReactNode; lead?: ReactNode; id?: string; icon?: LucideIcon }) {
  return (
    <div className="nx-head" id={id}>
      {Icon && <span className="nx-head-tile" aria-hidden><Icon /></span>}
      <h2 className="nx-h2">{title}{accent && <> <span className="nx-accent">{accent}</span></>}</h2>
      {lead && <p className="nx-lead">{lead}</p>}
    </div>
  );
}

/** A number that counts up or down to its new value when it changes, instead of jumping. */
export function Ticking({ value }: { value: number | null }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (value === null || start === null || start === value) { from.current = value; setShown(value); return; }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 900);
      const eased = 1 - (1 - k) ** 3;
      setShown(Math.round(start + (value - start) * eased));
      if (k < 1) raf = requestAnimationFrame(step); else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="tabular-nums">{fmt(shown)}</span>;
}

/** One number in a card: the figure, what it counts, and its icon in the corner. */
export function Stat({ icon: Icon, value, label }: { icon: LucideIcon; value: ReactNode; label: string }) {
  return (
    <div className="nx-card nx-stat">
      <Icon aria-hidden className="nx-stat-icon" />
      <div className="nx-stat-value">{value}</div>
      <div className="nx-stat-label">{label}</div>
    </div>
  );
}

/** A plan: its name, price, a line about it, what you get, and one button. `lit` is the one in the theme colour. */
export function Plan({ name, icon: Icon, price, per, note, text, items, tag, lit = false, children }: {
  name: string; icon?: LucideIcon; price: string; per: string; note?: string; text: string; items: string[]; tag?: string; lit?: boolean; children: ReactNode;
}) {
  return (
    <div className={cn("nx-card nx-plan", lit && "nx-plan-lit")}>
      {tag && <span className="nx-plan-tag">{tag}</span>}
      <div className="nx-plan-name">{Icon && <Icon aria-hidden />}{name}</div>
      <div className="nx-plan-price">{price}<small>{per}</small></div>
      {note && <div className="nx-plan-note">{note}</div>}
      <p className="nx-plan-text">{text}</p>
      <ul className="nx-ticks">
        {items.map((item) => <li key={item}><Check aria-hidden />{item}</li>)}
      </ul>
      <div className="nx-plan-foot">{children}</div>
    </div>
  );
}

/** `code` inside an answer becomes a code chip. */
function withCode(text: string) {
  return text.split(/(`[^`]+`)/).map((x, i) => x.startsWith("`") && x.endsWith("`") ? <code key={i} className="g-code">{x.slice(1, -1)}</code> : <Fragment key={i}>{x}</Fragment>);
}

/** Questions, each in its own card, one open at a time. */
export function Questions({ items }: { items: [string, string][] }) {
  const [open, setOpen] = useState(-1);
  return (
    <div className="nx-faq">
      {items.map(([q, a], i) => (
        <div key={q} className="nx-card nx-q" data-open={open === i || undefined}>
          <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
            <span>{q}</span><ChevronDown aria-hidden />
          </button>
          <div className="nx-q-body"><div><p>{withCode(a)}</p></div></div>
        </div>
      ))}
    </div>
  );
}

/** The last card on a page, in the theme colour: one ask and its buttons. */
export function Closing({ title, text, children }: { title: ReactNode; text: ReactNode; children: ReactNode }) {
  return (
    <Section>
      <div className="nx-closing">
        <h2 className="nx-closing-title">{title}</h2>
        <p className="nx-closing-text">{text}</p>
        <div className="nx-closing-actions">{children}</div>
      </div>
    </Section>
  );
}

/**
 * A few cards shown one at a time: the chosen one in front, its neighbours behind it at either side,
 * dimmed, with arrows and dots under them. A tap on a side card, an arrow, a dot or a sideways swipe
 * brings another to the front. It never turns by itself. Every card shares one grid cell, so the
 * stage is as tall as the tallest card. The swipe here is for the cards, so the page swipe (SwipeNav)
 * is told to leave it alone with data-noswipe.
 */
export function Showcase({ items, start = 0, label }: { items: { key: string; name: string; node: ReactNode }[]; start?: number; label: string }) {
  const n = items.length;
  const [at, setAt] = useState(start);
  const touch = useRef<number | null>(null);
  // Where the turn before this one stood: a card that has to cross to the far side is moved there at once.
  const before = useRef(start);
  useEffect(() => { before.current = at; }, [at]);
  const go = (k: number) => setAt(((k % n) + n) % n);
  const place = (k: number, front: number) => {
    let d = (k - front + n) % n;
    if (d > n / 2) d -= n;
    return d;
  };
  return (
    <div className="nx-show">
      <div
        className="nx-show-stage"
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        data-noswipe=""
        onTouchStart={(e) => { touch.current = e.touches[0]?.clientX ?? null; }}
        onTouchEnd={(e) => {
          const from = touch.current;
          const to = e.changedTouches[0]?.clientX;
          touch.current = null;
          if (from != null && to != null && Math.abs(to - from) > 40) go(at + (to < from ? 1 : -1));
        }}
      >
        {items.map((item, k) => {
          const d = place(k, at);
          const crossed = Math.abs(d - place(k, before.current)) > n / 2;
          return (
            <div
              key={item.key}
              className="nx-show-card"
              data-d={Math.abs(d) > 1 ? "far" : String(Math.abs(d))}
              style={{ "--x": d, ...(crossed ? { transition: "none" } : {}) } as CSSProperties}
              aria-hidden={d !== 0}
              onClick={d !== 0 ? () => go(k) : undefined}
            >
              {/* A card at the side can't be used: a press on it lands on the wrapper and brings it to the front. */}
              <div className="nx-show-in" inert={d !== 0}>{item.node}</div>
            </div>
          );
        })}
      </div>
      <div className="hl-nav">
        <button type="button" className="hl-arrow" aria-label="Previous" onClick={() => go(at - 1)}><ChevronLeft aria-hidden /></button>
        <div className="hl-dots">
          {items.map((item, k) => <button key={item.key} type="button" aria-label={item.name} aria-current={k === at} className="hl-dot" onClick={() => go(k)} />)}
        </div>
        <button type="button" className="hl-arrow" aria-label="Next" onClick={() => go(at + 1)}><ChevronRight aria-hidden /></button>
      </div>
    </div>
  );
}
