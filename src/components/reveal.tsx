import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A short fade up as the element scrolls into view. The element is visible until this runs, so the page
 * never depends on its script to show anything: what is already on the screen when the page starts stays
 * exactly where it is, and only what is still below the screen is held back and faded up, just before it
 * comes into view.
 */
export function Reveal({
  as: Tag = "div",
  delay = 0,
  className,
  children,
  style,
  ...rest
}: {
  as?: ElementType;
  delay?: number;
  className?: string;
  children?: ReactNode;
  style?: CSSProperties;
  id?: string;
  [data: `data-${string}`]: string | undefined;
  "aria-hidden"?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // A whole public-page section (.nx-fade) zooms up once it is properly on the screen, the way hesis's
    // recording of another site does (23:35 on 2026-11-22), so the movement is seen; anything else fades
    // up just before it arrives.
    const late = Boolean(className?.split(/\s+/).includes("nx-fade"));
    // On the screen already (or above it): it is simply there. "in" is still set, for styles that key off it.
    if (typeof IntersectionObserver === "undefined" || el.getBoundingClientRect().top < window.innerHeight * (late ? 1 : 1.08)) {
      el.classList.add("in", "now");
      return;
    }
    el.classList.add("wait");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.remove("wait");
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0, rootMargin: late ? "0px 0px -12% 0px" : "0px 0px 8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [className]);
  return (
    <Tag ref={ref} {...rest} className={cn("reveal", className)} style={{ ...style, ["--d" as string]: `${delay}ms` }}>
      {children}
    </Tag>
  );
}
