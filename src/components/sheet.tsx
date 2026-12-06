// A sheet that comes up from the bottom of the screen (from 768px, a panel in the middle), after greed's menus and
// pickers (hesis, 2026-11-28: "make the entire website look like this"): a grabber, a title with a square close
// button, then whatever it holds. A tap on the dimmed page, the close button, Escape or a drag down on the top closes
// it. The page under it does not scroll while it is open. Used by the site menu, the command categories and
// Discover's tag filter. Styles: sh-* at the end of styles.css.
import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Sheet({ open, onClose, title, label, className, children }: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const live = useRef(onClose);
  live.current = onClose;
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  useEffect(() => {
    if (!open) return;
    setDrag(0);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") live.current(); };
    window.addEventListener("keydown", key);
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    const t = setTimeout(() => box.current?.focus({ preventScroll: true }), 40);
    return () => { clearTimeout(t); html.style.overflow = before; window.removeEventListener("keydown", key); };
  }, [open]);
  const down = (e: React.PointerEvent) => { start.current = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const move = (e: React.PointerEvent) => { if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current)); };
  const up = () => {
    if (start.current === null) return;
    start.current = null;
    if (drag > 90) live.current();
    setDrag(0);
  };
  return (
    <div className={cn("sh", open && "sh-open", className)} aria-hidden={!open} inert={!open}>
      <button type="button" className="sh-scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div ref={box} className="sh-box" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
        style={drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}>
        <div className="sh-grip" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <i aria-hidden />
          {title !== undefined && (
            <div className="sh-head">
              <div className="sh-title">{title}</div>
              <button type="button" className="sh-x" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={onClose}><X aria-hidden /></button>
            </div>
          )}
        </div>
        <div className="sh-body">{children}</div>
      </div>
    </div>
  );
}
