import { PREMIUM_ON } from "@/lib/premium-switch";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { RIVALS, rivalBySlug } from "@/data/compare";
import { BOUNTY_PRICE, Disclaimer, useFill, Versus } from "@/components/compare";
import { Reveal } from "@/components/reveal";
import { INVITE_URL } from "@/lib/site";

// One bot beside rival, after guns.lol's comparison pages: pricing at a glance, features side by side,
// why choose rival, which one is right for you (both ways), the other comparisons, then the sources.

export const Route = createFileRoute("/compare_/$slug")({
  loader: ({ params }) => {
    const rival = rivalBySlug(params.slug);
    if (!rival) throw notFound();
    return { slug: rival.slug, name: rival.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.name ?? "Compare"} vs rival` },
      { name: "description", content: `rival beside ${loaderData?.name ?? "another bot"}: pricing, features and which one fits your server, with sources.` },
      { property: "og:title", content: `${loaderData?.name ?? "Compare"} vs rival` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Rival,
});

function Rival() {
  const { slug } = Route.useLoaderData();
  const rival = rivalBySlug(slug)!;
  const fill = useFill();
  return (
    <main className="g-wrap cp pb-20">
      <header className="cp-top">
        <Versus rival={rival} />
        <h1>{rival.name} vs rival</h1>
        <p>{rival.intro}</p>
        <div className="cp-actions">
          <a href={INVITE_URL} className="cp-btn">Add rival <ArrowRight aria-hidden /></a>
          <a href="#features" className="cp-btn cp-btn-dark">Compare features</a>
        </div>
      </header>

      <Reveal as="section" className="nx-fade cp-sec">
        <h2>Pricing at a glance</h2>
        <p className="cp-lead">What each one costs, as listed on its own site.</p>
        <div className="cp-two">
          <div className="cp-card cp-card-lit">
            <div className="cp-who">rival</div>
            <div className="cp-price">Free</div>
            {PREMIUM_ON
              ? <><div className="cp-note">Premium {BOUNTY_PRICE.monthly} a month, or {BOUNTY_PRICE.yearly} a year</div><p className="cp-fine">Premium is optional. The bot and its dashboard are free.</p></>
              : <><div className="cp-note">Nothing to buy</div><p className="cp-fine">The bot, its dashboard and every extra are free.</p></>}
          </div>
          <div className="cp-card">
            <div className="cp-who">{rival.name}</div>
            <div className="cp-price">{rival.price.amount}</div>
            <div className="cp-note">{rival.price.note}</div>
            <p className="cp-fine">{rival.price.small}</p>
          </div>
        </div>
      </Reveal>

      <Reveal as="section" className="nx-fade cp-sec" id="features">
        <h2>Features side by side</h2>
        <p className="cp-lead">A direct look at the main differences between rival and {rival.name}.</p>
        <div className="cp-table" role="table">
          <div className="cp-row cp-row-head" role="row"><span role="columnheader">Category</span><span role="columnheader">rival</span><span role="columnheader">{rival.name}</span></div>
          {rival.rows.map((row) => (
            <div key={row.category} className="cp-row" role="row">
              <span className="cp-cat" role="rowheader">{row.category}</span>
              <span role="cell" data-who="bounty">{fill(row.bounty)}</span>
              <span role="cell" data-who={rival.name}>{fill(row.other)}</span>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal as="section" className="nx-fade cp-sec">
        <h2>Why choose rival?</h2>
        <p className="cp-lead">The places rival comes out ahead of {rival.name}.</p>
        <div className="cp-actions cp-actions-mid"><a href={INVITE_URL} className="cp-btn">Add rival <ArrowRight aria-hidden /></a></div>
        <div className="cp-why">
          {rival.why.map((w) => (
            <div key={w.title} className="cp-card">
              <span className="cp-tick" aria-hidden><Check /></span>
              <h3>{w.title}</h3>
              <p>{fill(w.text)}</p>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal as="section" className="nx-fade cp-sec">
        <h2>Which one is right for you?</h2>
        <p className="cp-lead">It comes down to what you want from a bot. Here is where each one makes the most sense.</p>
        <div className="cp-two">
          <div className="cp-card">
            <div className="cp-who">rival</div>
            <h3>rival is a better fit if…</h3>
            <ul className="cp-fit">{rival.fitBounty.map((t) => <li key={t}>{t}</li>)}</ul>
            <a href={INVITE_URL} className="cp-btn cp-btn-dark cp-btn-wide">Add rival <ArrowRight aria-hidden /></a>
          </div>
          <div className="cp-card">
            <div className="cp-who">{rival.name}</div>
            <h3>{rival.name} is a better fit if…</h3>
            <ul className="cp-fit cp-fit-other">{rival.fitOther.map((t) => <li key={t}>{t}</li>)}</ul>
            <a href={rival.site} target="_blank" rel="noreferrer nofollow" className="cp-btn cp-btn-dark cp-btn-wide">Visit official site <ArrowUpRight aria-hidden /></a>
          </div>
        </div>
      </Reveal>

      <Reveal as="section" className="nx-fade cp-sec">
        <h2>Compare rival with more bots</h2>
        <div className="cp-more">
          {RIVALS.filter((r) => r.slug !== rival.slug).map((r) => (
            <Link key={r.slug} to="/compare/$slug" params={{ slug: r.slug }} className="cp-more-row">
              <span><small>rival vs</small>{r.name}</span><ArrowRight aria-hidden />
            </Link>
          ))}
        </div>
      </Reveal>

      <div className="cp-sources">
        <span>Sources:</span>
        {rival.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer nofollow">{s.label} <ArrowUpRight aria-hidden /></a>)}
        {PREMIUM_ON && <Link to="/premium">rival pricing</Link>}
        <Link to="/commands">rival commands</Link>
      </div>
      <Disclaimer rival={rival} />
    </main>
  );
}
