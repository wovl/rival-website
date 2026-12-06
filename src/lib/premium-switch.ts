// rival Premium is switched off for now (hesis, 2026-11-27: "Remove premium, we're removing it for now. We'll
// re-institute it later. So save it, for when I bring it back"; the extras are free for everyone meanwhile).
//
// Nothing was deleted. While this is false, the site stops selling and pointing at Premium: the menus, the
// footer, the homepage's pricing and Purchase button, the sitemap, and /premium itself (a short "switched off"
// page, with the real page and its Stripe links still in src/routes/premium.tsx behind this switch). The
// dashboard unlocks everything by itself, because the bot's API answers "active" for everyone while its own
// switch is off (PREMIUM in the bot's .env, core/premium.js).
//
// To bring Premium back: set this to true here, and PREMIUM=on in the bot's .env.
export const PREMIUM_ON = false;
/** Pages a menu should not list while Premium is off. */
export const shown = <T extends { to: string }>(pages: readonly T[]): T[] => pages.filter((p) => PREMIUM_ON || p.to !== "/premium");

// ---- 2026-11-27 (hesis: "remove any instances of premium on the website"). While Premium is off, the word is not
// shown anywhere on the site. Nothing is deleted from the data files: these helpers cut it out as the data is read,
// so setting PREMIUM_ON back to true brings every line back.
const WORD = /premium/i;
/** Whether a value says "premium" anywhere inside it. */
export const mentions = (x: unknown): boolean =>
  typeof x === "string" ? WORD.test(x) : Array.isArray(x) ? x.some(mentions) : !!x && typeof x === "object" ? Object.values(x).some(mentions) : false;
const upper = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
/** A line of text without it: a few known shapes are reworded, and any sentence still naming it is dropped ("" when nothing is left). */
export function cutText(s: string): string {
  if (PREMIUM_ON || !WORD.test(s)) return s;
  let t = s
    .replace(/, premium up to (\d+)\]/i, "]").replace(/10-100\]/, "10-500]")
    .replace(/\] \(premium: ([^)]+)\)/i, (_all, more: string) => `|${more.split(/,\s*/).join("|")}]`)
    .replace(/\s*\((?:a )?premium[^)]*\)/gi, "")
    .replace(/ · Premium\b/g, "").replace(/, Premium and /g, " and ")
    .replace(/^rival Premium tools: /, "Tools: ").replace(/ a premium site /, " another site ")
    .replace(/^Premium: /, "");
  if (/^Premium [a-z]/.test(t)) t = t.slice(8);
  t = upper(t);
  if (!WORD.test(t)) return t;
  return t.split(/(?<=[.!?])\s+/).filter((part) => !WORD.test(part)).join(" ").trim();
}
/** The same for a whole structure: strings are cut, and list entries left empty or still naming it are dropped. */
export function cutDeep<T>(x: T): T {
  if (PREMIUM_ON || !mentions(x)) return x;
  if (typeof x === "string") return cutText(x) as T;
  if (Array.isArray(x)) {
    const gone = (v: unknown): boolean => v === "" || mentions(v) || (Array.isArray(v) && v.some((c) => c === ""))
      || (!!v && typeof v === "object" && !Array.isArray(v) && "v" in v && ((v as { v: unknown }).v === "" || (Array.isArray((v as { v: unknown }).v) && ((v as { v: unknown[] }).v).length === 0)));
    return x.map((v) => cutDeep(v)).filter((v) => !gone(v)) as T;
  }
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === "url" || k === "slug" || k === "t" ? v : cutDeep(v)])) as T;
  return x;
}
