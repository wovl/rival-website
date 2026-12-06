import { PREMIUM_ON } from "@/lib/premium-switch";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlignJustify, Award, BarChart3, Brain, Coins, Database, FileText, TrendingUp, Check, Clock, Crown, FastForward, Filter, Gauge, Globe, HeartPulse, IdCard, Image as ImageIcon, LayoutGrid, Link2,
  MessageSquare, Palette, PenTool, Send, Server, ShieldCheck, Smartphone, Smile, Sparkles, Type, UserRoundCheck, Wand2, Wrench, X, type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import premium from "@/data/premium.json";
import { sessionQuery } from "@/lib/queries";
import { fmt, INVITE_URL, SUPPORT_URL } from "@/lib/site";
import { Closing, Head, Plan, Questions, Section, Showcase, Top } from "@/components/nx";

export const Route = createFileRoute("/premium")({
  // While Premium is off the page is not shown at all (hesis, 2026-11-27: "remove any instances of premium").
  beforeLoad: () => { if (!PREMIUM_ON) throw redirect({ to: "/", replace: true }); },
  head: () => ({
    meta: [
      { title: "Premium — rival" },
      ...(PREMIUM_ON ? [] : [{ name: "robots", content: "noindex" }]),
      { name: "description", content: "rival Premium: realistic generators, deeper stats and lookups, smarter AI, bot styles and higher limits. £6.99 a month or £59.99 a year." },
      { property: "og:title", content: "rival Premium" },
      { property: "og:description", content: "Same rival, no ceiling. Deeper stats, smarter AI, realistic generators and higher limits." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PREMIUM_ON ? Premium : PremiumOff,
});

/** While Premium is switched off (src/lib/premium-switch.ts): one short page, no prices and no way to pay. The real page is below, untouched. */
function PremiumOff() {
  return (
    <>
      <Top title="Premium is switched off" lead="rival Premium is off for now. Everything it added (the extra generators, deeper stats, the top AI models and the higher limits) is free for everyone until it comes back." />
      <Section>
        <div className="flex flex-wrap justify-center gap-3">
          <a href={INVITE_URL} className="bx bx-main">Add to Discord</a>
          <Link to="/commands" className="bx">See commands</Link>
        </div>
      </Section>
    </>
  );
}

type PlanKey = "monthly" | "yearly";
/** Stripe Payment Links in rival's Stripe account (live), made at 00:22 on 2026-11-23 from its existing £6.99/month and £59.99/year prices, each carrying metadata.plan for the bot's webhook. */
const PAYMENT_LINKS: Record<PlanKey, string> = {
  monthly: "https://buy.stripe.com/00w3cxcsC2Y23gacB98bS00",
  yearly: "https://buy.stripe.com/9B66oJ3W656a3ga7gP8bS01",
};
const RAW = premium.plans as Record<string, { label: string; price: number; interval: string | null; slots: number; legacy?: boolean }>;

/** What the website shows; prices come straight from the bot (core/premium.js). */
export const PLANS = (["monthly", "yearly"] as const).map((key) => ({
  key,
  name: `Premium · ${RAW[key]?.label ?? key}`,
  price: (RAW[key]?.price ?? 0) / 100,
  interval: RAW[key]?.interval ?? "month",
  slots: RAW[key]?.slots ?? 1,
}));

const PERK_ICONS: Record<string, LucideIcon> = {
  "fa-mobile-screen": Smartphone, "fa-chart-line": BarChart3, "fa-id-card": IdCard, "fa-memory": Brain, "fa-brain": Brain, "fa-link": Link2,
  "fa-pen-ruler": PenTool, "fa-palette": Palette, "fa-clock-rotate-left": Clock, "fa-gauge": Gauge, "fa-heart-pulse": HeartPulse, "fa-wand-magic-sparkles": Wand2,
  "fa-server": Server, "fa-comment-dots": MessageSquare, "fa-filter": Filter, "fa-user-clock": UserRoundCheck, "fa-face-grin-squint": Smile,
  "fa-align-justify": AlignJustify, "fa-globe": Globe, "fa-toolbox": Wrench, "fa-crown": Crown,
  "fa-coins": Coins, "fa-award": Award, "fa-shield-halved": ShieldCheck, "fa-chart-pie": TrendingUp, "fa-box-archive": Database, "fa-file-export": FileText,
  "fa-table-columns": LayoutGrid, "fa-image": ImageIcon, "fa-signature": Type, "fa-paper-plane": Send, "fa-forward-fast": FastForward,
};
const PERKS = premium.perks as { icon: string; title: string; text: string }[];

const FAQ: [string, string][] = [
  ["Who gets Premium, me or my server?", "You buy it, then switch it on for one server you manage with `,premium activate`. Move it whenever you like with `,premium deactivate` in the old server, or from the dashboard."],
  ["Do I get new commands?", "A few: weekly and monthly coin payouts, wanted posters, trading cards, awards, a server security check and application stats. Mostly, Premium adds extras to the commands you already use: more stats, deeper lookups, realism on generators, longer AI answers and higher limits. Free keeps working exactly as before."],
  ["How do I pay?", "Card, Apple Pay or Google Pay through Stripe. rival never sees your card details."],
  ["Can I cancel?", "Yes, any time from the billing portal. Premium stays on until the end of the period you paid for."],
  ["Refunds?", "If something isn't working, talk to us in the support server first. The refund policy has the details."],
];

const LIMITS = premium.limits as Record<string, { free: number; premium: number }>;
/** The limits Premium raises, in the order shown. The numbers are the bot's own (premium.json). */
const LIMIT_ROWS: [string, string][] = [
  ["autoresponders", "Autoresponders"],
  ["automodWords", "Blocked words and phrases"],
  ["backups", "Server backups"],
  ["tags", "Tags"],
  ["reminders", "Reminders at once"],
  ["joinPingChannels", "Ping-on-join channels"],
  ["aiCharacters", "AI characters"],
];
const FREE = ["Every command and module", "The dashboard", "Antinuke and the nuke shield", "Tickets, VoiceMaster, music and levels", "Logging, giveaways and reaction roles"];

/** Free and Premium side by side: what both have, the limits Premium raises, and the extras only it has. */
function Compare() {
  const yes = <Check aria-label="Yes" className="nx-cmp-yes" />;
  const no = <X aria-label="No" className="nx-cmp-no" />;
  return (
    <div className="nx-card nx-cmp" role="table" aria-label="Free and Premium compared">
      <div className="nx-cmp-row nx-cmp-head" role="row"><span role="columnheader">What you get</span><span role="columnheader">Free</span><span role="columnheader">Premium</span></div>
      {["Every command and module", "The dashboard"].map((name) => (
        <div key={name} className="nx-cmp-row" role="row"><span role="cell">{name}</span><span role="cell">{yes}</span><span role="cell">{yes}</span></div>
      ))}
      {LIMIT_ROWS.filter(([key]) => LIMITS[key]).map(([key, name]) => (
        <div key={key} className="nx-cmp-row" role="row"><span role="cell">{name}</span><span role="cell">{fmt(LIMITS[key]!.free)}</span><span role="cell"><b>{fmt(LIMITS[key]!.premium)}</b></span></div>
      ))}
      <div className="nx-cmp-row" role="row"><span role="cell">The {PERKS.length} extras below</span><span role="cell">{no}</span><span role="cell">{yes}</span></div>
    </div>
  );
}

/** Every extra, as a grid of small cards. */
function Perks() {
  return (
    <Section id="perks" className="scroll-mt-28">
      <Head title={`${PERKS.length} extras,`} accent="on top of free" lead="Everything Premium switches on, across the economy, stats, lookups, generators, security, AI and limits." />
      <div className="nx-grid">
        {PERKS.map((perk, i) => {
          const Icon = PERK_ICONS[perk.icon] ?? Sparkles;
          return (
            <div key={perk.title} className="nx-card nx-feature">
              <span className="nx-feature-icon"><Icon aria-hidden /></span>
              <div className="min-w-0">
                <h3>{perk.title}</h3>
                <p>{perk.text}</p>
              </div>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function Premium() {
  const { data: session, isFetched } = useQuery(sessionQuery);
  const [paid, setPaid] = useState(false);
  const [going, setGoing] = useState<PlanKey | null>(null);
  // Buying goes straight to Stripe's own checkout page (hesis, 00:21 on 2026-11-23), a Payment Link per plan
  // in rival's Stripe account. The buyer's Discord ID rides along as client_reference_id, which is how the
  // bot's webhook knows whose Premium to switch on, so you log in with Discord first: logged out, a buy
  // button goes to the login and comes back to /premium?checkout=<plan>, which then carries on to Stripe.
  const buy = useCallback((key: PlanKey) => {
    const id = session?.user?.id;
    setGoing(key);
    window.location.href = id && /^\d{17,20}$/.test(id)
      ? `${PAYMENT_LINKS[key]}?client_reference_id=${id}`
      : `/api/public/auth/login?next=${encodeURIComponent(`/premium?checkout=${key}`)}`;
  }, [session]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("paid") === "1") setPaid(true);
    const p = q.get("checkout");
    // Back from the login: carry on to Stripe, once, and only when the login really worked.
    if ((p === "monthly" || p === "yearly") && isFetched && session?.user?.id) {
      window.history.replaceState(null, "", "/premium");
      buy(p);
    }
  }, [isFetched, session, buy]);
  const monthly = PLANS[0]!;
  const yearly = PLANS[1]!;
  const saving = Math.round((1 - yearly.price / (monthly.price * 12)) * 100);

  return (
    <main className="nx-home">
      {paid && (
        <div className="fixed inset-x-0 top-24 z-[60] mx-auto w-[min(92vw,480px)]">
          <div className="gh-paid g-panel flex items-start gap-3 !p-4 shadow-2xl">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-black"><Check className="size-4" strokeWidth={3} /></span>
            <div className="min-w-0 flex-1">
              <div className="font-medium text-white">You&apos;re Premium, thank you!</div>
              <p className="mt-0.5 text-[13.5px] text-[var(--g-mute)]">Run <code className="g-code">,premium activate</code> in the server you want it on, or turn it on from the dashboard. A receipt is on its way to your email.</p>
            </div>
            <button type="button" aria-label="Close" onClick={() => setPaid(false)} className="g-icon-btn"><X /></button>
          </div>
        </div>
      )}
      {/* No hero (hesis, 00:17 on 2026-11-23: "remove the entire hero, just go from pay monthly or yearly",
          after guns.lol's premium page): the page opens on the plans, under a plain heading. */}
      <section id="plans" className="nx-hero pm-top scroll-mt-28">
        <Top title={<>Pay monthly or yearly. <span className="nx-accent">Same Premium either way.</span></>} lead="For one server you manage. Cancel any time and it stays on until the end of what you paid for." />
        {/* One plan in front, the other two behind it at the sides: arrows, dots, a tap or a swipe to change. It opens on Yearly. */}
        <Showcase
          label="Plans"
          start={2}
          items={[
            { key: "free", name: "Free", node: (
              <Plan name="Free" price="£0" per="/forever" text="The whole bot. Nothing is switched off until you pay." items={FREE}>
                <a href={INVITE_URL} className="bx bx-main">Add to Discord</a>
              </Plan>
            ) },
            { key: "monthly", name: "Monthly", node: (
              <Plan name="Monthly" icon={Crown} price={`£${monthly.price.toFixed(2)}`} per="/month" note="Billed every month" text="Premium for one server, paid a month at a time." items={INCLUDED}>
                <button type="button" onClick={() => buy("monthly")} disabled={going !== null} className="bx bx-main">{going === "monthly" ? "Opening Stripe…" : "Get monthly"}</button>
              </Plan>
            ) },
            { key: "yearly", name: "Yearly", node: (
              <Plan lit name="Yearly" icon={Crown} tag={`Save ${saving}%`} price={`£${yearly.price.toFixed(2)}`} per="/year" note={`£${(yearly.price / 12).toFixed(2)} a month, paid yearly`} text="The same Premium for a year, for less." items={INCLUDED}>
                <button type="button" onClick={() => buy("yearly")} disabled={going !== null} className="bx bx-main">{going === "yearly" ? "Opening Stripe…" : "Get yearly"}</button>
              </Plan>
            ) },
          ]}
        />
      </section>

      <Section>
        <Head title="Free and Premium," accent="side by side" />
        <div><Compare /></div>
      </Section>

      <Perks />

      <Section>
        <Head title="Frequently asked questions" lead={<>Still stuck? Ask in the <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="nx-link">support server</a>.</>} />
        <Questions items={FAQ} />
      </Section>

      <Closing title="Ready when you are" text="Pay by card, Apple Pay or Google Pay through Stripe, then switch it on for the server you choose.">
        <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="bx bx-ink">Ask a question</a>
        <button type="button" onClick={() => buy("yearly")} disabled={going !== null} className="bx bx-main">Get Premium</button>
      </Closing>
    </main>
  );
}

const INCLUDED = [
  "Deeper stats, lookups and realistic generators",
  "Smarter AI with longer answers",
  "Higher limits on autoresponders, words and counters",
  "Twelve dashboard themes and a Premium badge",
];
