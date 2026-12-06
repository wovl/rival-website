import { PREMIUM_ON } from "@/lib/premium-switch";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { RIVALS } from "@/data/compare";
import { BOUNTY_PRICE, Disclaimer, Versus } from "@/components/compare";
import { Reveal } from "@/components/reveal";

// "How rival stacks up": one card per bot, each to its own page (hesis, 02:36 on 2026-11-23, after
// guns.lol's comparison pages). What may be said about another bot is in data/compare.ts.

export const Route = createFileRoute("/compare")({
  head: () => ({
    meta: [
      { title: "Compare rival with other Discord bots" },
      { name: "description", content: "rival beside bleed, greed and stain: pricing, dashboards, commands and where each one is the better fit." },
      { property: "og:title", content: "How rival stacks up" },
      { property: "og:description", content: "rival beside bleed, greed and stain, with sources." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Compare,
});

function Compare() {
  return (
    <main className="g-wrap cp pb-20">
      <header className="cp-top">
        <h1>How rival stacks up</h1>
        <p>Every bot has its strengths. See what each one offers and which makes the most sense for your server.</p>
      </header>
      <div className="cp-list">
        {RIVALS.map((r) => (
          <Reveal key={r.slug} className="nx-fade cp-card">
            <Versus rival={r} />
            <p className="cp-card-text">{r.blurb}</p>
            <hr />
            <div className="cp-price-label">rival</div>
            <div className="cp-price">Free{PREMIUM_ON && <small> · Premium {BOUNTY_PRICE.monthly} a month</small>}</div>
            <div className="cp-price-label">{r.name}</div>
            <div className="cp-price cp-price-other">{r.price.amount}</div>
            <Link to="/compare/$slug" params={{ slug: r.slug }} className="cp-btn cp-btn-wide">See full comparison <ArrowRight aria-hidden /></Link>
          </Reveal>
        ))}
      </div>
      <Disclaimer />
    </main>
  );
}
