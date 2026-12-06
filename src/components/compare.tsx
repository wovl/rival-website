// The comparison pages' shared pieces (src/routes/compare.tsx and compare_.$slug.tsx, cp-* styles).
// The shape follows guns.lol's comparison pages; the rules for what may be said are in data/compare.ts.
import { useQuery } from "@tanstack/react-query";
import premium from "@/data/premium.json";
import commands from "@/data/commands.json";
import { statsQuery } from "@/lib/queries";
import { botLogosQuery } from "@/lib/bot-logos.functions";
import { fmt } from "@/lib/site";
import { REVIEWED, RIVALS, type Rival } from "@/data/compare";
import { PREMIUM_ON } from "@/lib/premium-switch";

const money = (pence: number) => `£${(pence / 100).toFixed(2)}`;
export const BOUNTY_PRICE = { monthly: money(premium.plans.monthly.price), yearly: money(premium.plans.yearly.price) };
const LIMITS = premium.limits;
const AI_PERK = (premium.perks as { title: string; text: string }[]).find((p) => p.title === "3× AI")?.text ?? "";
const AI_DAILY = AI_PERK.match(/(\d+) a day instead of (\d+)/);

/** rival's own figures, read from the same files the rest of the site uses, for the {…} marks in data/compare.ts. */
export function useFill() {
  const { data } = useQuery(statsQuery);
  const servers = data?.servers ?? null;
  const values: Record<string, string> = {
    price: `${BOUNTY_PRICE.monthly} a month or ${BOUNTY_PRICE.yearly} a year`,
    commands: `${fmt(Math.floor((commands as unknown[]).length / 100) * 100)}+`,
    servers: servers !== null ? `${fmt(servers)} servers right now. rival is the newer, smaller bot.` : "rival is the newer, smaller bot.",
    backups: PREMIUM_ON ? `${LIMITS.backups.free} free, ${LIMITS.backups.premium} with Premium.` : `Up to ${LIMITS.backups.premium}, free.`,
    autoresponders: PREMIUM_ON ? `${LIMITS.autoresponders.free} free, ${LIMITS.autoresponders.premium} with Premium.` : `${LIMITS.autoresponders.premium}, free.`,
    ai: !PREMIUM_ON ? (AI_DAILY ? `Free: ${AI_DAILY[1]} questions and images a day. No voting.` : "Free with a daily allowance. No voting.") : AI_DAILY ? `Free: ${AI_DAILY[2]} questions and images a day, ${AI_DAILY[1]} with Premium. No voting.` : "Free with a daily allowance, more with Premium. No voting.",
  };
  return (text: string) => text.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all);
}

/** "rival vs bleed" with each one's picture, after guns.lol's (hesis, 21:43 on 2026-11-24): rival's cat (its logo
 * since 2026-11-25, hesis's own drawing; it replaced the money bag at 23:34 that night) and the other
 * bot's own Discord picture, read live (botLogosQuery). Until it arrives, or if Discord gives none, a plain tile
 * with the name's first letter holds its place so nothing moves. */
export function Versus({ rival }: { rival: Rival }) {
  const { data: logos } = useQuery(botLogosQuery);
  const pic = logos?.[rival.slug] ?? null;
  return (
    <div className="cp-vs">
      <span className="cp-vs-who"><img className="cp-logo cp-logo-cut" src="/images/brand/rival-avatar-256.webp?v=1" alt="" width={34} height={36} /><b>rival</b></span>
      <i>vs</i>
      <span className="cp-vs-who">
        {pic ? <img className="cp-logo" src={pic} alt="" width={36} height={36} loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <span className="cp-logo cp-logo-blank" aria-hidden>{rival.name.slice(0, 1)}</span>}
        <b>{rival.name}</b>
      </span>
    </div>
  );
}

/** The small print under every comparison: who we are not, and when this was checked. */
export function Disclaimer({ rival }: { rival?: Rival }) {
  const names = (rival ? [rival] : RIVALS).map((r) => r.name).join(", ");
  return (
    <p className="cp-small">
      rival is not affiliated with, endorsed by, or sponsored by {names}. All product names and logos are the property of their respective owners and are used only to identify them for comparison.
      Features and prices change: check each bot's own site before deciding. Information last reviewed {REVIEWED}.
    </p>
  );
}
