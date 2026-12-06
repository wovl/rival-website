/**
 * Christmas on the site: falling snow, the winter banner behind the homepage's hero and above its
 * footer, the hat on the logo, snow on the main buttons (festive.tsx, xm-* styles).
 * On from 15 November to 5 January, by the visitor-facing date in UTC; change the dates here.
 */
/** hesis asked on 2026-11-22 (the same evening it went up) for Christmas to come off "for now". Set to true to bring it back. */
export const CHRISTMAS = false;

export function festive(now: Date = new Date()): boolean {
  if (!CHRISTMAS) return false;
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  return (m === 11 && d >= 15) || m === 12 || (m === 1 && d <= 5);
}
