// The flat pieces the commands list, the embed builder and Discover share (fl-* styles at the end of
// styles.css), in the site's guns.lol design: near-black, #141415 cards with a hairline rim, white
// medium-weight headings, plum for what is chosen and orchid for accents. hesis asked on 2026-11-23 for
// those three pages to match the rest of the site.
import type { ComponentType, ReactNode, SVGProps } from "react";
import { cn } from "@/lib/utils";

type IconType = ComponentType<SVGProps<SVGSVGElement>>;

/** A page's top: a small tile with its icon, the heading, one grey line, and anything to do (buttons, a switch). */
export function FlatTop({ icon: Icon, title, lead, children, className }: { icon: IconType; title: ReactNode; lead?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <header className={cn("fl-top", className)}>
      <span className="fl-tile" aria-hidden><Icon /></span>
      <h1>{title}</h1>
      {lead && <p>{lead}</p>}
      {children && <div className="fl-actions">{children}</div>}
    </header>
  );
}

/** Two or three choices side by side; the chosen one is plum. */
export function FlatSeg<T extends string>({ items, value, onChange, label, className }: {
  items: { id: T; label: ReactNode; icon?: IconType; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("fl-seg", className)} role="tablist" aria-label={label}>
      {items.map((it) => (
        <button key={it.id} type="button" role="tab" aria-selected={value === it.id} data-on={value === it.id || undefined} onClick={() => onChange(it.id)}>
          {it.icon && <it.icon aria-hidden />}
          {it.label}
          {it.count !== undefined && <span className="fl-n">{it.count.toLocaleString()}</span>}
        </button>
      ))}
    </div>
  );
}

/** A row of filters as chips that scrolls sideways when it runs out of room; the chosen one is plum. */
export function FlatChips<T extends string>({ items, value, onChange, label, className }: {
  items: { id: T; label: ReactNode; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("fl-chips", className)} role="tablist" aria-label={label} data-noswipe="">
      {items.map((it) => (
        <button key={it.id} type="button" role="tab" aria-selected={value === it.id} data-on={value === it.id || undefined} onClick={() => onChange(it.id)}>
          {it.label}
          {it.count !== undefined && <span className="fl-n">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}
