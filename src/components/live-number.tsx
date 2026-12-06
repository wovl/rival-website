// A number that glides from one real reading to the next (hesis, 2026-11-23: "I wanna see the numbers go
// up, live"). When a new value arrives it counts there evenly over `over` ms, which is how long the page
// waits before asking again, so a busy counter is always moving and always lands on a value the bot
// really reported. It never shows anything outside the two readings it is moving between.
import { useEffect, useRef, useState } from "react";

const full = (n: number) => Math.round(n).toLocaleString("en-US");

/**
 * `rise` (hesis, 01:57 on 2026-11-26: "when you go on it make everything go up quickly, at their own rate"): the first
 * reading is counted up to from `rise` below it over `riseMs`, fast at first and settling as it lands, and readings
 * that arrive meanwhile move the finish line rather than restarting it. After that it is the plain live glide above.
 * It always finishes on the bot's latest real reading.
 */
export function LiveNumber({ value, over = 3_000, className, format = full, rise = 0, riseMs = 4_000 }: { value: number | null | undefined; over?: number; className?: string; format?: (n: number) => string; rise?: number; riseMs?: number }) {
  const [shown, setShown] = useState<number | null>(() => (value === null || value === undefined ? null : Math.max(0, value - rise)));
  const from = useRef<number | null>(shown);
  const shownRef = useRef<number | null>(shown);
  const target = useRef<number | null>(value ?? null);
  if (value !== null && value !== undefined) target.current = value;
  const rising = useRef(false);
  const risen = useRef(false);
  const has = value !== null && value !== undefined;

  // The count-up on arrival, once.
  useEffect(() => {
    if (!has || risen.current || rise <= 0 || target.current === null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      risen.current = true;
      shownRef.current = target.current;
      setShown(target.current);
      return;
    }
    risen.current = true;
    rising.current = true;
    const start = Math.max(0, target.current - rise);
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / riseMs));
      const eased = 1 - (1 - k) ** 3;
      const end = target.current ?? start;
      const v = Math.round(start + (end - start) * eased);
      shownRef.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
      else rising.current = false;
    };
    raf = requestAnimationFrame(step);
    // A remount in development runs this again from the start.
    return () => { cancelAnimationFrame(raf); rising.current = false; risen.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [has]);

  useEffect(() => {
    if (value === null || value === undefined) return;
    if (rising.current || (rise > 0 && !risen.current)) return;
    const start = shownRef.current;
    if (start === null || start === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shownRef.current = value;
      from.current = value;
      setShown(value);
      return;
    }
    from.current = start;
    const t0 = performance.now();
    // A big jump (the first reading after a gap) eases in; an ordinary step moves evenly so it reads as live.
    const big = Math.abs(value - start) > Math.max(1000, Math.abs(start) * 0.05);
    const time = big ? 1_200 : over;
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / time));
      const eased = big ? 1 - (1 - k) ** 3 : k;
      const v = Math.round(start + (value - start) * eased);
      shownRef.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, over, rise]);
  return <span className={className}>{shown === null ? "—" : format(shown)}</span>;
}

/** Seconds since a start, counted on the page every second: "3d 4h 12m 09s". */
export function LiveUptime({ seconds, at }: { seconds: number | null | undefined; at: number | null | undefined }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (seconds === null || seconds === undefined || !at || now === null) return <>—</>;
  const s = Math.max(0, Math.floor(seconds + (now - at) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return <>{d ? `${d}d ` : ""}{d || h ? `${h}h ` : ""}{pad(m)}m {pad(sec)}s</>;
}
