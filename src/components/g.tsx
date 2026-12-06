/**
 * greed-style building blocks shared by every page: page intro, segmented tabs, toggle rows, empty states
 * and the floating "on this page" pill. Styles live in styles.css under `g-*`.
 */
import { ChevronUp } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type IconType = ComponentType<{ className?: string; strokeWidth?: number }>;

export function IconTile({ icon: Icon, size = "md", className }: { icon: IconType; size?: "md" | "sm" | "xs"; className?: string }) {
  return (
    <span className={cn("g-tile", size === "sm" && "g-tile-sm", size === "xs" && "g-tile-xs", className)}>
      <Icon strokeWidth={2} />
    </span>
  );
}

/** Icon tile, big title, grey lead, then the thin rule (greed's page top). */
export function PageIntro({ icon, title, lead, center = false, rule = true, children, className }: {
  icon?: IconType; title: ReactNode; lead?: ReactNode; center?: boolean; rule?: boolean; children?: ReactNode; className?: string;
}) {
  return (
    <header className={cn("g-rise", center && "text-center", className)}>
      {icon && <IconTile icon={icon} className={cn("mb-6", center && "mx-auto")} />}
      <h1 className="g-h1">{title}</h1>
      {lead && <p className={cn("g-lead mt-3 max-w-2xl", center && "mx-auto")}>{lead}</p>}
      {children && <div className={cn("mt-6", center && "flex justify-center")}>{children}</div>}
      {rule && <hr className="g-rule mt-9" />}
    </header>
  );
}

export type SegItem<T extends string> = { id: T; label: ReactNode; count?: number | string; icon?: IconType };

export function Seg<T extends string>({ items, value, onChange, fill = false, label, className }: {
  items: SegItem<T>[]; value: T; onChange: (id: T) => void; fill?: boolean; label?: string; className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("g-seg", fill && "g-seg-fill", className)}>
      {items.map((item) => (
        <button key={item.id} type="button" role="tab" aria-selected={item.id === value} data-on={item.id === value || undefined} onClick={() => onChange(item.id)}>
          {item.icon && <item.icon className="size-4" />}
          {item.label}
          {item.count !== undefined && <span className="g-seg-n">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

/**
 * Tabs along a hairline: plain words, the chosen one white with the accent line under it, each with
 * its count. For picking one of many on the public pages (command categories, Discover's tags); the
 * row scrolls sideways when it runs out of room and keeps the chosen tab in view. Dashboard pages use Seg.
 */
export function UTabs<T extends string>({ items, value, onChange, label, className }: {
  items: SegItem<T>[]; value: T; onChange: (id: T) => void; label?: string; className?: string;
}) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = row.current;
    const on = box?.querySelector<HTMLElement>("[data-on]");
    if (!box || !on) return;
    // Scrolls the row itself, never the page.
    const left = on.offsetLeft - 24;
    const right = on.offsetLeft + on.offsetWidth + 24;
    if (left < box.scrollLeft) box.scrollTo({ left, behavior: "smooth" });
    else if (right > box.scrollLeft + box.clientWidth) box.scrollTo({ left: right - box.clientWidth, behavior: "smooth" });
  }, [value]);
  return (
    <div ref={row} role="tablist" aria-label={label} className={cn("g-utabs", className)}>
      {items.map((item) => (
        <button key={item.id} type="button" role="tab" aria-selected={item.id === value} data-on={item.id === value || undefined} onClick={() => onChange(item.id)}>
          {item.icon && <item.icon />}
          {item.label}
          {item.count !== undefined && <span className="g-utabs-n">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} data-on={on || undefined} className="g-toggle" onClick={() => onChange(!on)} />;
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("g-panel", className)}>{children}</div>;
}

/** One setting: title and grey description on the left, its control on the right (or below with `stack`). */
export function Row({ title, desc, children, stack = false, htmlFor }: { title: ReactNode; desc?: ReactNode; children?: ReactNode; stack?: boolean; htmlFor?: string }) {
  return (
    <div className={cn("g-row", stack && "g-row-stack")}>
      <div className="g-row-main">
        {htmlFor ? <label htmlFor={htmlFor} className="g-row-title block">{title}</label> : <div className="g-row-title">{title}</div>}
        {desc && <div className="g-row-desc">{desc}</div>}
      </div>
      {children}
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="g-section-label">{children}</h2>;
}

export function Empty({ icon, title, text, children, className }: { icon: IconType; title: ReactNode; text?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("g-empty", className)}>
      <IconTile icon={icon} size="sm" className="g-tile-mute" />
      <div className="g-empty-title">{title}</div>
      {text && <p className="g-empty-text">{text}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

/** `**bold**` and `code` inside short strings. `{p}` becomes the prefix. */
export function rich(text: string, prefix = ","): ReactNode {
  return text.replace(/\{p\}/g, prefix).split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <b key={i}>{part.slice(2, -2)}</b>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={i} className="g-code">{part.slice(1, -1)}</code>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * greed's reading pill: a ring that fills as you read, "3 / 9" and the current heading, fixed at the bottom
 * of the screen. Tap it to open "On this page". On wide screens it sits beside the article instead.
 */
export function TocPill({ sections, side = false }: { sections: { id: string; title: string }[]; side?: boolean }) {
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1);
      setVisible(window.scrollY > 120);
      let idx = 0;
      sections.forEach((section, i) => {
        const el = document.getElementById(section.id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.35) idx = i;
      });
      setActive(idx);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, [sections]);

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", away);
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("mousedown", away); window.removeEventListener("keydown", escape); };
  }, [open]);

  if (sections.length < 2) return null;
  const r = 8;
  const c = 2 * Math.PI * r;
  const go = (id: string) => {
    setOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div ref={ref} className={cn("g-toc", side && "g-toc-side")} data-open={open || undefined} data-hidden={!visible && !open ? true : undefined}>
      <div className="g-toc-list" aria-hidden={!open && !side}>
        <div>
          <div className="g-toc-head">On this page</div>
          <nav aria-label="On this page" className="pb-2">
            {sections.map((section, i) => (
              <button key={section.id} type="button" tabIndex={open || side ? 0 : -1} className="g-toc-item" data-on={i === active || undefined} onClick={() => go(section.id)}>{section.title}</button>
            ))}
          </nav>
        </div>
      </div>
      <button type="button" className="g-toc-bar" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <svg viewBox="0 0 20 20" className="g-toc-ring" aria-hidden>
          <circle cx="10" cy="10" r={r} stroke="#292b32" />
          <circle cx="10" cy="10" r={r} stroke="#ececee" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0.04, progress))} strokeLinecap="round" style={{ transition: "stroke-dashoffset .3s" }} />
        </svg>
        <span className="g-toc-n">{active + 1} / {sections.length}</span>
        <span className="g-toc-title">{sections[active]?.title}</span>
        <ChevronUp className={cn("g-toc-chev size-[18px] shrink-0 text-[#989da6] transition-transform duration-500", open && "rotate-180")} />
      </button>
    </div>
  );
}
