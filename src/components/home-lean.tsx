// The homepage, rebuilt on 2026-11-22 in the site's new look (nx-* styles; the pieces are in nx.tsx):
// a centred hero, the live numbers as cards, what rival does, the platforms, reviews, the two plans,
// questions, and a closing card. Every number and price comes from the real data, never typed in.
import { PREMIUM_ON } from "@/lib/premium-switch";
import { Link } from "@tanstack/react-router";
import { CatMark } from "@/components/mascot";
import { BeachScene } from "@/components/beach";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, ChevronRight, Crown, Headphones, Heart, Mic, Plug, ScrollText, Server, ShieldCheck, Sparkles, Terminal, Ticket, Trophy, Users, Zap, type LucideIcon,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import premium from "@/data/premium.json";
import { INTEGRATIONS, type Integration } from "@/data/integrations";
import { DiscordIcon, VerifiedBadge } from "@/components/icons";
import { RateSummary } from "@/components/rate-bounty";
import { Reveal } from "@/components/reveal";
import { OwnerNote } from "@/components/server-reviews";
import { Closing, Head, Plan, Questions, Section, Stat, Ticking } from "@/components/nx";
import { A, GxHead } from "@/components/home-guns";
import { fmt, guildIcon, INVITE_URL, SUPPORT_URL } from "@/lib/site";
import { LATEST } from "@/lib/changelog";
import { HeroDemo } from "@/components/hero-demo";
import { ReachLine, ScaleDeck } from "@/components/home-scale";
import { numbersQuery, reviewsQuery } from "@/lib/queries";
import { short } from "@/components/numbers";
import { Starfield } from "@/components/starfield";
import { useOnScreen } from "@/components/home-widgets";
import type { Stats } from "@/lib/discord.functions";
import type { ServerReview } from "@/lib/reviews.functions";

/* ------------------------------------------------------------------ hero */

/**
 * The one badge after a server's name in the row under the hero (hesis, 23:26, 23:30 and 23:34 on
 * 2026-11-22, with the two pictures he sent): the globe when the server is in Discord's server
 * discovery, otherwise the house when it is boosted, otherwise none. Never both. "Boosted" is read
 * from the server's boost-only features (animated icon, banner, invite splash, vanity link), since
 * the bot's server list carries no boost level; "in discovery" is Discord's DISCOVERABLE feature.
 */
function ServerBadge({ boosted, discoverable }: { boosted: boolean; discoverable: boolean }) {
  if (discoverable) return <img className="nx-badge" src="/images/badges/discoverable.png" alt="In server discovery" title="In server discovery" width={22} height={22} />;
  if (boosted) return <img className="nx-badge" src="/images/badges/boosted.png" alt="Boosted server" title="Boosted" width={22} height={22} />;
  return null;
}

/** How fast the server row moves by itself, in pixels a second (it was about 54 until 17:31 on 2026-11-23: "a bit faster"). */
const BELT_SPEED = 84;

/**
 * The servers going past, moved by hand as well as by itself (hesis, 17:31 on 2026-11-23: "make it so you
 * can scroll through them, but if you swipe, it smoothly goes back to the original speed, not just never
 * ending"). The row is drawn twice and moved with a transform, so it loops without a seam. A finger or a
 * mouse drags it either way; let go and it carries on at the speed of the flick, then eases back to its own
 * pace in about a second, whichever way it was thrown. Up-and-down scrolling over it is left to the page
 * (touch-action: pan-y), and the page swipe is told to leave it alone. On a very wide screen with few
 * servers it draws the row as many times as it takes to fill the width. It only runs while it is on screen,
 * and with reduced motion it stands still until it is dragged.
 *
 * A server in the row can be a link (see HomeHero). So a press only becomes a drag once it has moved a few
 * pixels: until then the pointer is left with what was pressed, and a plain click or tap opens the link the
 * ordinary way. The click that ends a drag is swallowed, so letting go over a server never opens it.
 */
function Belt({ row: draw, label }: { row: (hidden: boolean) => ReactNode; label: string }) {
  // How many times the row is drawn: twice loops on most screens; a very wide one with few servers needs more to stay full.
  const [copies, setCopies] = useState(2);
  const count = useRef(copies);
  count.current = copies;
  const box = useRef<HTMLDivElement | null>(null);
  const track = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = box.current;
    const row = track.current;
    if (!el || !row) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const own = () => (calm.matches ? 0 : BELT_SPEED);
    let x = 0;
    let v = own();
    let last = 0;
    let raf = 0;
    let seen = true;
    let held: { id: number; x: number; t: number } | null = null;
    /** How far the press in hand has moved, and whether it has become a drag (the row then owns the pointer). */
    let moved = 0;
    let dragging = false;
    const DRAG_AFTER = 6;
    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!held) {
        // Back toward its own pace: most of the way within a second.
        v += (own() - v) * Math.min(1, dt * 2.4);
        x += v * dt;
      }
      const one = row.scrollWidth / count.current;
      if (one > 0) x = ((x % one) + one) % one;
      row.style.transform = `translate3d(${-x}px, 0, 0)`;
      raf = seen && !document.hidden ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => { if (!raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => { seen = Boolean(entry?.isIntersecting); wake(); });
    io?.observe(el);
    document.addEventListener("visibilitychange", wake);
    const fill = () => {
      const one = row.scrollWidth / count.current;
      if (one > 0) setCopies((had) => Math.max(had, Math.min(8, Math.ceil(el.clientWidth / one) + 1)));
    };
    fill();
    window.addEventListener("resize", fill);

    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      held = { id: e.pointerId, x: e.clientX, t: performance.now() };
      moved = 0;
      dragging = false;
      v = 0;
    };
    const move = (e: PointerEvent) => {
      if (!held || e.pointerId !== held.id) return;
      const now = performance.now();
      const dx = e.clientX - held.x;
      const dt = Math.max(1, now - held.t) / 1000;
      moved += Math.abs(dx);
      if (!dragging && moved > DRAG_AFTER) {
        dragging = true;
        el.setPointerCapture?.(e.pointerId);
        el.dataset["held"] = "";
      }
      x -= dx;
      // The speed of the hand, smoothed over the last few moves, is what it leaves with.
      v = v * 0.6 + (-dx / dt) * 0.4;
      held = { id: held.id, x: e.clientX, t: now };
    };
    const up = (e: PointerEvent) => {
      if (!held || e.pointerId !== held.id) return;
      // A finger that rested before lifting leaves it where it is, not flying.
      if (performance.now() - held.t > 90) v = 0;
      v = Math.max(-3200, Math.min(3200, v));
      held = null;
      delete el.dataset["held"];
      // The click that follows this (if one does) has run by then; a later click, or Enter on a link, is its own.
      if (dragging) window.setTimeout(() => { dragging = false; }, 0);
    };
    // Letting go after a drag is not a click on the server under the pointer.
    const click = (e: MouseEvent) => {
      if (!dragging) return;
      dragging = false;
      e.preventDefault();
      e.stopPropagation();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    // A press that never became a drag is not captured, so it can be let go outside the row.
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("resize", fill);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
    };
  }, []);
  return (
    <div ref={box} className="hz-marq hz-belt" aria-label={label} data-noswipe="">
      <div ref={track} className="hz-marq-track">{Array.from({ length: copies }, (_, k) => <Fragment key={k}>{draw(k > 0)}</Fragment>)}</div>
    </div>
  );
}

/**
 * The top of the homepage (hesis, 03:09 on 2026-11-23: "redo the whole hero, do it yourself with design,
 * look at bleed, guns.lol, greed, stain and seize, just make sure it matches the rest of the website").
 * Their shared shape (an announcement on top, a short headline, a line under it, two buttons, then proof)
 * in the site's own flat look: near-black, white medium-weight type with the key words in orchid, plum
 * buttons, #121213 cards with a hairline rim. Top to bottom:
 *   - the newest update as a pill, from the changelog;
 *   - the headline and what rival does;
 *   - Add to Discord and See Premium;
 *   - how many members across how many servers (ReachLine, home-scale.tsx), then the servers themselves
 *     going past.
 * The demo and the live numbers card that used to sit under the buttons are HomeDemo now, further down.
 * Every number and command is real: statsQuery for the counts, commands.json for the commands.
 */
/**
 * The homepage hero since 22:47 on 2026-11-25 (hesis sent bleed.bot's hero: "lowkey copy the bleed hero, but put our
 * coloring in… you can give it a hint of uniqueness"). bleed's arrangement (a large centred headline with one lit
 * word, a line, two pill buttons, the count in two lines, then the servers as icon, name and members with no pill),
 * in the cat's colours, with rival's own words. The unique touches are the cat's: the lit word runs from cream into
 * its mauve, the Invite sparkle is its eye yellow, and a few of the dots behind the page glow yellow (ct-sky).
 */
export function HomeHero({ data }: { data: Stats }) {
  // The hero since 19:59 on 2026-12-03 (hesis: "remove the rounded square, make the hero completely black, take up
  // the whole phone, make it grand… Poppins, semi bold… stars, not a lot… the servers swoosh in one by one").
  // Full screen, pitch black with a few stars, then the content of the homepage slides up over it on a grey sheet
  // (HeroCover in index.tsx). Only the count here stays as a number on the homepage.
  return (
    <section className="hx">
      <Starfield stars={34} shooting={3} seed={9} className="sf-hx" />
      <div className="hx-in">
        <h1 className="hx-h1">rival is the best bot on&nbsp;Discord.</h1>
        <p className="hx-lead">Moderation, security, music, tickets and levels in one bot, set up in minutes and run from one dashboard.</p>
        <div className="hx-actions">
          <a href={INVITE_URL} className="hx-btn hx-btn-main"><DiscordIcon aria-hidden /> Add to Discord</a>
          <Link to="/dashboard" className="hx-btn">Dashboard <ChevronRight aria-hidden /></Link>
        </div>
      </div>
      <div className="hx-foot">
        {data.users !== null && data.servers !== null && (
          <p className="hx-count">Trusted by <b><Ticking value={data.users} /></b> members across <b><Ticking value={data.servers} /></b> servers</p>
        )}
        {data.top.length > 0 && <ServerShow servers={data.top} />}
      </div>
    </section>
  );
}

/**
 * The servers, one at a time (hesis, 19:59 on 2026-12-03: "they swoosh in, get to the middle and slow down and stop,
 * quickly but not instantly… just the server icon, rolling in, spinning, then a pill comes out to the right of it with
 * the name and members and the discovery icon… then it goes off to the right, accelerating… 2.2 seconds in, 2 in the
 * middle, 1.8 out"). Each server gets one 6-second turn (hx-sw-* keyframes in styles.css): the icon rolls in from the
 * side fast and brakes hard into the middle, the name slides out of it, and just after that the pair takes off to
 * the right, picking up speed. The next one starts as soon as it has gone. A server that has made a way in public is a
 * link to join it. With reduced motion each one simply appears in place for six seconds.
 */
const SHOW_MS = 4800;
function ServerShow({ servers }: { servers: Stats["top"] }) {
  const [at, setAt] = useState(0);
  const [box, seen] = useOnScreen<HTMLDivElement>("0px");
  useEffect(() => {
    if (!seen || servers.length < 1) return;
    const id = window.setInterval(() => setAt((n) => n + 1), SHOW_MS);
    return () => window.clearInterval(id);
  }, [seen, servers.length]);
  const g = servers[at % servers.length]!;
  const icon = guildIcon(g.id, g.icon, 128);
  const inside = (
    <>
      <span className="hx-sw-icon">{icon ? <img src={icon} alt="" decoding="async" draggable={false} /> : <span className="hx-sw-blank">{g.name.slice(0, 2)}</span>}</span>
      <span className="hx-sw-pill">
        <span className="hx-sw-name"><span>{g.name}</span><ServerBadge boosted={g.boosted} discoverable={g.discoverable} /></span>
        <span className="hx-sw-sub">{fmt(g.members)} members</span>
      </span>
    </>
  );
  return (
    <div ref={box} className="hx-sw" aria-label="Some of the servers rival runs in" data-noswipe="">
      {g.join
        ? <a key={at} href={g.join} target="_blank" rel="noopener noreferrer" className="hx-sw-item" title={`Join ${g.name}`} aria-label={`Join ${g.name} on Discord`} data-run={seen || undefined}>{inside}</a>
        : <div key={at} className="hx-sw-item" data-run={seen || undefined}>{inside}</div>}
    </div>
  );
}

/**
 * The demo (Tickets, Giveaways, VoiceMaster typed out and answered, as in Discord) with the live numbers
 * under it. It opened the page under the hero's buttons until hesis, 17:21 on 2026-11-24: "love the cool
 * animation but move it down to be above the other animation of perspective" (HomeScale, just below it).
 */
export function HomeDemo({ data }: { data: Stats }) {
  return (
    <Section className="gx hd-sec">
      <GxHead icon="chat" title={<>See it <A>in Discord</A></>} lead="Pick one and watch it set up, the way it looks in your server." />
      <HeroDemo />
    </Section>
  );
}

/* ------------------------------------------------------------------ numbers */

/**
 * The live numbers as cards. Servers and members are read from Discord every 15 seconds while the page
 * is open; commands is the length of the command list; "commands run" is the bot's own all-time count
 * and is only shown when the bot answers with it.
 */
export function HomeStats({ data }: { data: Stats }) {
  const { data: numbers } = useQuery(numbersQuery);
  const ran = numbers?.areas.find((area) => area.id === "commands")?.headline;
  return (
    <Section>
      <Head title="The numbers," accent="live" lead="Counted from Discord and from the bot itself, not typed in." />
      {/* On a phone the cards sit side by side and the row slides freely under a finger (no snapping); the page swipe leaves it alone. */}
      <div className="nx-stats" data-noswipe="">
        <div><Stat icon={Server} value={<Ticking value={data.servers} />} label="Servers" /></div>
        <div><Stat icon={Users} value={<Ticking value={data.users} />} label="Members in those servers" /></div>
        <div><Stat icon={Terminal} value={fmt(data.commands)} label="Commands" /></div>
        {ran && <div><Stat icon={Zap} value={short(ran.value)} label="Commands run" /></div>}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ what rival does */

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: ShieldCheck, title: "Antinuke & moderation", text: "A nuke shield in every server that stops a nuke and puts the server back, 17 antinuke rules, and warnings, timeouts and cases for your staff." },
  { icon: Ticket, title: "Tickets", text: "A support panel with your own topics. Each ticket opens a private channel and saves a transcript when it closes." },
  { icon: Mic, title: "VoiceMaster", text: "Members make their own voice channels and run them from one panel: lock, hide, rename, set a limit or hand it over." },
  { icon: Headphones, title: "Music", text: "Play from links and searches with a live player card, a queue and controls everyone in the call can use." },
  { icon: Trophy, title: "Levels & community", text: "Chat and voice levels with role rewards, giveaways, a starboard and reaction roles to keep people coming back." },
  { icon: ScrollText, title: "Logging", text: "Messages, members, roles and moderation, each in the channel you pick, so nothing happens without a record." },
];

/** What rival does, in six cards, and the way to the full command list. */
export function HomeFeatures({ commands }: { commands: number }) {
  return (
    <Section>
      <Head title="Everything below is free." accent="Turn on what you need." lead="Set up from Discord or from the dashboard, in about a minute." />
      <div className="nx-grid">
        {FEATURES.map(({ icon: Icon, title, text }, i) => (
          <div key={title} className="nx-card nx-feature">
            <span className="nx-feature-icon"><Icon aria-hidden /></span>
            <div className="min-w-0">
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="nx-actions">
        <Link to="/commands" className="bx bx-dark">See all {fmt(commands)} commands <ArrowRight aria-hidden /></Link>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ platforms */

const bold = (text: string) => text.split(/\*\*([^*]+)\*\*/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));

/** A platform, after bleed's cards (hesis, 2026-11-30): its own logo (simple-icons) in a rounded tile ringed in its
 *  colour, its name beside it, then what rival does with it, the key words (bold in integrations.ts) in its colour,
 *  on a card washed with that colour from the corner. */
function PlatformCard({ it, hidden }: { it: Integration; hidden?: boolean }) {
  return (
    <div className="ig-card ig-card-wb" style={{ "--tint": it.tint } as CSSProperties} aria-hidden={hidden || undefined}>
      <div className="ig-top">
        <span className="ig-icon"><svg viewBox="0 0 24 24" aria-hidden><path d={it.icon.path} /></svg></span>
        <h3>{it.name}</h3>
      </div>
      <p>{bold(it.text)}</p>
    </div>
  );
}

/**
 * A row that moves along slowly by itself and can also be slid by hand. It is a normal scrolling row
 * (so a finger, a trackpad and the keyboard all work), nudged a little each frame while it is on
 * screen; touching, hovering or scrolling it holds it still, and it carries on a moment after. The
 * children are drawn twice so it can loop. With reduced motion it does not move by itself.
 */
function Drift({ children, speed = 30, label }: { children: (hidden: boolean) => ReactNode; speed?: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = 0;
    let hold = 0;
    let seen = false;
    let x = el.scrollLeft;
    const io = new IntersectionObserver(([e]) => { seen = Boolean(e?.isIntersecting); last = 0; });
    io.observe(el);
    const step = (t: number) => {
      const dt = last ? Math.min(t - last, 50) : 0;
      last = t;
      const half = el.scrollWidth / 2;
      if (seen && t > hold && half > el.clientWidth) {
        // Start from where a hand left it, not from where the row was before it was touched.
        if (Math.abs(el.scrollLeft - x) > 2) x = el.scrollLeft;
        x += (speed * dt) / 1000;
        if (x >= half) x -= half;
        el.scrollLeft = x;
      }
      raf = requestAnimationFrame(step);
    };
    const stop = () => { hold = Infinity; };
    const soon = () => { hold = performance.now() + 2400; };
    const on: [string, () => void][] = [["pointerdown", stop], ["touchstart", stop], ["mouseenter", stop], ["focusin", stop], ["pointerup", soon], ["touchend", soon], ["touchcancel", soon], ["mouseleave", soon], ["focusout", soon], ["wheel", soon]];
    on.forEach(([name, fn]) => el.addEventListener(name, fn, { passive: true }));
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); io.disconnect(); on.forEach(([name, fn]) => el.removeEventListener(name, fn)); };
  }, [speed]);
  return (
    <div ref={ref} className="ig-row" data-noswipe="" role="group" aria-label={label} tabIndex={0}>
      {children(false)}{children(true)}
    </div>
  );
}

/**
 * Every platform rival reaches, as wide cards in one row that drifts along and can be slid by hand
 * (hesis, 23:13 on 2026-11-22, after another bot's integrations section). The names, texts and colours
 * are rival's own list (data/integrations.ts).
 */
export function HomePlatforms() {
  return (
    <Section className="gx">
      <GxHead icon="link2" title={<>Integrations with your <A>favourite platforms</A></>} lead="Look things up, download them and follow live feeds without anyone leaving the chat." />
      <Drift label={`The ${INTEGRATIONS.length} platforms rival works with`}>
        {(hidden) => INTEGRATIONS.map((it) => <PlatformCard key={`${it.name}-${hidden}`} it={it} hidden={hidden} />)}
      </Drift>
    </Section>
  );
}

/* ------------------------------------------------------------------ what rival draws */

/**
 * Three of the pictures rival draws, fanned out and tilted (hesis sent another site's three tilted
 * cards as the shape to use, for "rival generations"; made shorter at his word at 23:13 on
 * 2026-11-22). They are drawn here in CSS after the bot's own cards, with the bot's own example words,
 * because the saved pictures of the real ones still carry the old logo. The welcome card greets "you"
 * in the biggest server rival is in (its real name and icon).
 */
export function HomeMade({ top }: { top: Stats["top"] }) {
  const server = top[0];
  const icon = server ? guildIcon(server.id, server.icon, 128) : null;
  return (
    <Section className="nx-made-wrap">
      <Head title="Pictures, drawn" accent="by the bot" lead="Welcome cards, quote cards and game tables, made fresh for each message." />
      <div className="nx-made" role="img" aria-label="Examples of a welcome card, a quote card and a blackjack table drawn by rival">
        <div className="nx-made-card nx-made-a" aria-hidden>
          <span className="nx-made-tag">Welcome card</span>
          <div className="nx-wel">
            {icon ? <img src={icon} alt="" /> : <span className="nx-wel-blank" />}
            <small>WELCOME TO</small>
            <b>{server?.name ?? "your server"}</b>
            <span>you</span>
            <em>@you</em>
          </div>
        </div>
        <div className="nx-made-card nx-made-b" aria-hidden>
          <span className="nx-made-tag">Quote card</span>
          <div className="nx-quo">
            <i>“</i>
            <p>Right-click any message, pick Apps → Quote, and it becomes a card like this.</p>
            <b>- rival</b>
            <em>@rival</em>
          </div>
        </div>
        <div className="nx-made-card nx-made-c" aria-hidden>
          <span className="nx-made-tag">Blackjack</span>
          <div className="nx-bj">
            <header><b>rival</b> BLACKJACK</header>
            <small>Dealer <u>17</u></small>
            <div><span>K<i>♠</i></span><span data-red>7<i>♥</i></span></div>
            <small>You <u>21</u></small>
            <div><span data-red>A<i>♥</i></span><span>Q<i>♠</i></span></div>
            <footer>BLACKJACK! YOU WIN 150</footer>
          </div>
        </div>
      </div>
      <p className="nx-made-note">Drawn here as examples. The real ones are made by the bot in your server.</p>
    </Section>
  );
}

/* ------------------------------------------------------------------ reviews */

const compact = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(Math.round(n / 100) / 10).toString().replace(/\.0$/, "")}k` : String(n));

/**
 * One review as a card, after bleed's (hesis, 00:08 on 2026-11-23): the server on top (round icon, name,
 * its badge, members), then its words in large type between straight quotes. The lead card is tinted
 * with the server's own colours (its icon, blurred far out behind the card) and its words are centred.
 * No person is named under a review: the reviews are kept per server and nothing else is known.
 */
function ReviewCard({ review, lead }: { review: ServerReview; lead?: boolean }) {
  const [icon, setIcon] = useState(review.icon ?? null);
  const badge = review.badge;
  return (
    <figure className={lead ? "rw-card rw-lead" : "rw-card"}>
      {lead && icon && <img className="rw-glow" src={icon} alt="" aria-hidden referrerPolicy="no-referrer" />}
      <figcaption className="rw-by">
        {icon
          ? <img src={icon} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setIcon(null)} />
          : <span className="rw-none" aria-hidden>{review.name.trim().charAt(0).toUpperCase()}</span>}
        <div className="min-w-0">
          <div className="rw-name">
            <span className="truncate">{review.name}</span>
            {(badge === "verified" || badge === "partnered") && <VerifiedBadge className={`rw-badge rw-badge-${badge}`} />}
            {(badge === "discoverable" || badge === "boosted") && <ServerBadge boosted={badge === "boosted"} discoverable={badge === "discoverable"} />}
          </div>
          <div className="rw-members">{compact(review.members)} members</div>
        </div>
      </figcaption>
      <blockquote className="rw-text"><i aria-hidden>&quot;</i>{review.text}<i aria-hidden>&quot;</i></blockquote>
    </figure>
  );
}

/**
 * "rival, to scale", just above the reviews (hesis, 17:28 on 2026-11-23: "make the rival animation to
 * perspective be just above website reviews"; it was under the hero's server row). The two cards on their
 * conveyor (ScaleDeck in home-scale.tsx): the numbers drawn to scale, and who made rival behind them.
 */
export function HomeScale({ data }: { data: Stats }) {
  return (
    <Section className="gx sk-sec">
      <GxHead icon="chart" title={<>rival, put <A>to scale</A></>} lead="How big the bot is, drawn against things you know. Swipe the card up to meet who made it." />
      <ScaleDeck data={data} />
    </Section>
  );
}

/**
 * Reviews from servers rival is in (hesis, 23:13 on 2026-11-22, after another bot's reviews section):
 * a round heart tile over the heading, the biggest server's review as a wide card with its words
 * centred, the rest as cards under it (one column on a phone, two from 800px), each fading up as it
 * comes onto the screen. Then the owner's note and two ways to leave one. Only real reviews, each
 * matched to its real server.
 */
export function HomeReviews() {
  const { data: reviews = [] } = useQuery(reviewsQuery);
  const [first, ...rest] = reviews;
  return (
    <Section className="rw gx">
      {/* A soft lit horizon over the section, after greed's (hesis, 02:26 on 2026-11-28). */}
      <i className="rw-arc" aria-hidden />
      <GxHead icon="heart" title={<><span className="gx-a rw-under">Trusted</span> by servers</>} lead={reviews.length ? "What the servers that run rival say about it, in their own words." : "Run rival in your server? Tell us how it's going. Real reviews from real servers go up here, and nothing else does."} />
      {first && <ReviewCard review={first} lead />}
      {rest.length > 0 && (
        <div className="rw-list">
          {rest.map((review, k) => <Reveal key={`${review.name}-${k}`} className="nx-fade rw-item"><ReviewCard review={review} /></Reveal>)}
        </div>
      )}
      <OwnerNote />
      {/* The star rating (count and average, live) with the way to rate, and the support server for a server's own words. */}
      <RateSummary>
        <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="hz-btn hz-btn-dark rw-btn"><DiscordIcon aria-hidden /> Send us a review</a>
      </RateSummary>
    </Section>
  );
}

/* ------------------------------------------------------------------ plans */

const PRICE = { monthly: (premium.plans.monthly.price ?? 699) / 100, yearly: (premium.plans.yearly.price ?? 5999) / 100 };
/** The first few perks from the bot's own list, by title. */
const PERKS = (premium.perks as { title: string }[]).slice(0, 6).map((p) => p.title);
const FREE = ["Every command and module", "The dashboard", "Antinuke and the nuke shield", "Tickets, VoiceMaster, music and levels", "Logging, giveaways and reaction roles"];

/** Free and Premium side by side: what each is, what it costs, and the way to the full page. */
export function HomePlans() {
  const save = Math.round((1 - PRICE.yearly / (PRICE.monthly * 12)) * 100);
  return (
    <Section>
      <Head title="Free does the job." accent="Premium adds more." lead="Premium is for one server, monthly or yearly. Cancel whenever you like and it stays on until the end of what you paid for." />
      <div className="nx-plans">
        <div>
          <Plan name="Free" price="£0" per="/forever" text="The whole bot. Nothing is switched off until you pay." items={FREE}>
            <a href={INVITE_URL} className="bx bx-main">Add to Discord</a>
          </Plan>
        </div>
        <div>
          <Plan lit name="Premium" icon={Crown} tag={`Save ${save}% yearly`} price={`£${PRICE.monthly.toFixed(2)}`} per="/month" note={`or £${PRICE.yearly.toFixed(2)} a year`} text="Extras on the commands you already use, and higher limits." items={[...PERKS, "And more, listed on the Premium page"]}>
            <Link to="/premium" className="bx bx-main">See Premium</Link>
          </Plan>
        </div>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ questions */

const FAQ: [string, string][] = [
  ["Is rival free?", "Yes. Every command is free. Premium adds extras to the commands you already use, like deeper stats, smarter AI and higher limits."],
  ["How long does setup take?", "About a minute. Add rival, then run `,help` to browse the commands, or open the dashboard and switch on the modules you want without typing."],
  ["Do I need Administrator to set rival up?", "No. Manage Server is enough for the dashboard and setup commands, and rival only asks for the permissions its modules use."],
  ["What happens if my server gets nuked?", "The nuke shield is on in every server. rival keeps a backup, stops whoever is deleting channels or mass-pinging, and puts back what was removed."],
  ["Who gets Premium, me or my server?", "You buy it, then switch it on for one server you manage with `,premium activate`. Move it whenever you like with `,premium deactivate` in the old server."],
  ["Can I cancel Premium?", "Any time from the billing portal. Premium stays on until the end of the period you paid for."],
];

/** The short answers, one open at a time. */
export function HomeFaq() {
  return (
    <Section>
      <Head title="Frequently asked questions" lead={<>Anything else, ask in the <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="nx-link">support server</a>.</>} />
      <Questions items={FAQ} />
    </Section>
  );
}

/* ------------------------------------------------------------------ closing */

/** The last ask before the footer: add rival, with the live server count. */
export function HomeClosing({ servers }: { servers: number | null }) {
  return (
    <Closing title="Bring rival to your server" text={<>{servers ? `${fmt(servers)} servers already run it. ` : ""}Free to add, and set up in a minute.</>}>
      <Link to="/dashboard" className="bx bx-ink">Open dashboard</Link>
      <a href={INVITE_URL} className="bx bx-main">Add to Discord</a>
    </Closing>
  );
}
