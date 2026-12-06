// The homepage's middle since 02:20 on 2026-11-23: hesis sent a recording of another bot's homepage and
// asked for "the homepage contents to this, but in guns.lol's style". The order of the sections is taken
// from it (security, integrations, VoiceMaster, music, the many smaller features, the command count,
// reviews, a last call to add the bot); the look is guns.lol's: near-black, soft violet glows, glassy
// cards with a thin light rim, and the key words of each heading in a lilac gradient. Every feature
// named here is a real rival command (checked against src/data/commands.json), and the little pictures
// in the cards are drawn here in CSS, not copied from anywhere.
import { SupportQr } from "@/components/support-qr";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight, Check, ChevronDown, Crown, Eye, EyeOff, Info, KeyRound, Lock, LockOpen, Music, Pause, Pencil, SkipBack, SkipForward, Terminal, User, UserMinus, UserPlus, Users, Volume2, type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AiDemo } from "@/components/ai-demo";
import { AntinukeWidget, AntiraidWidget, AutomodWidget, ChannelWidget, FakePermsWidget, HomeWidget, LyricsWidget, PanelWidget, PlayerWidget, SetupWidget } from "@/components/home-widgets";
import { DiscordIcon } from "@/components/icons";
import { Reveal } from "@/components/reveal";
import { Section } from "@/components/nx";
import { fmt, INVITE_URL } from "@/lib/site";
import COMMANDS from "@/data/commands.json";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ pieces */

/**
 * One of the bot's own icons (the white ones in its assets/icons, copied to public/images/icons/bot), so
 * the site's headings carry the same icons people see in Discord (hesis, 02:27: "real icons like rival's
 * official icons in the bot", not generic ones, and no glow).
 */
export const BotIcon = ({ name, className }: { name: string; className?: string }) => (
  <img src={`/images/icons/bot/${name}.png`} alt="" aria-hidden width={128} height={128} loading="lazy" decoding="async" className={cn("gx-bi", className)} />
);

/**
 * A section heading: a round tile with one of the bot's icons, the heading with its key words lit, a grey line.
 * Since 02:09 on 2026-11-28 (hesis, recordings of bleed's and greed's homepages: "make the sector header icons look
 * like bleed's with greed's animation outline") the tile is a large dark disc with a lit rim, the bot's icon filled
 * with a teal gradient (the PNG is used as a mask, so it stays the bot's own icon), and a light running round the
 * rim with a dot at its head.
 */
export function GxHead({ icon, title, lead }: { icon: string; title: ReactNode; lead?: ReactNode }) {
  const mask = `url(/images/icons/bot/${icon}.png)`;
  return (
    <div className="gx-head">
      <span className="gx-tile gx-orb" aria-hidden><i className="gx-orb-run" /><i className="gx-ico" style={{ WebkitMaskImage: mask, maskImage: mask }} /></span>
      <h2 className="gx-h2">{title}</h2>
      {lead && <p className="gx-lead">{lead}</p>}
    </div>
  );
}
/** The words in a heading that carry the lilac gradient. */
export const A = ({ children }: { children: ReactNode }) => <span className="gx-a">{children}</span>;

/** A feature card: its title and one line, and one picture under them (above them with `top`, as some of bleed's are). */
function Card({ title, text, art, className, live, top }: { title: string; text: ReactNode; art?: ReactNode; className?: string; live?: boolean; top?: boolean }) {
  return (
    <Reveal className={cn("nx-fade gx-card gx-card-wb", live && "gx-card-live", top && "gx-card-top", className)}>
      <div className="gx-card-text">
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
      {art && (live ? <div className="gx-art gx-art-live">{art}</div> : <div className="gx-art" aria-hidden>{art}</div>)}
    </Reveal>
  );
}

/** How many commands match, from the public command list: exact under 50, else rounded down ("120+", "2,200+"). */
const LIST = COMMANDS as { n: string; m: string }[];
const howMany = (test: (c: { n: string; m: string }) => boolean = () => true) => {
  const n = LIST.filter(test).length;
  return n < 50 ? String(n) : `${fmt(Math.floor(n / (n >= 1000 ? 100 : 10)) * (n >= 1000 ? 100 : 10))}+`;
};
const COUNTS = {
  moderation: howMany((c) => c.m === "Moderation"),
  voicemaster: howMany((c) => c.m === "VoiceMaster"),
  music: howMany((c) => c.n.split(" ")[0] === "music"),
  ai: howMany((c) => c.n.split(" ")[0] === "ai"),
  all: howMany(),
};

/**
 * The pill under a section that goes to the command list, after bleed.bot's (hesis, 22:58 on 2026-11-25): a dark
 * pill with a ring, the terminal icon and the count in the cat's rose, the words in white, and an arrow.
 */
function More({ count, what }: { count: string; what: string }) {
  return (
    <div className="gx-more-row">
      <Link to="/commands" className="gx-more"><Terminal aria-hidden /> <b>{count}</b> {what} <ArrowRight aria-hidden className="gx-more-arrow" /></Link>
    </div>
  );
}

/* ------------------------------------------------------------------ pictures */

// The cards' pictures are working widgets since 02:26 on 2026-11-28 (home-widgets.tsx): the drawings that stood here
// (a struck-out message on a loop, a shield, a radar, a blank ID card, a grid of icons, a static player with grey bars,
// bars for lyrics) were replaced at hesis's word: "make them actually do something, not be placeholders".

/* ------------------------------------------------------------------ sections */

export function GxSecurity() {
  return (
    <Section className="gx">
      <GxHead icon="shield2" title={<>Serious <A>moderation</A> and <A>security</A></>} lead="The tools to keep your server clean and safe, free for every server." />
      <div className="gx-grid gx-grid-2">
        <Card title="Automod" text="Keep every chat clean with filters for invites, links, words, mass mentions, caps and spam." art={<AutomodWidget />} />
        <Card title="Fake permissions" text="Let roles use rival's moderation commands without handing out real Discord permissions." art={<FakePermsWidget />} />
        <Card title="Antinuke" text="Stops anyone wrecking the server, and puts channels and roles back from a backup." art={<AntinukeWidget />} />
        <Card title="Antiraid" text="Stops join raids: mass joins, brand new accounts and accounts with no profile picture." art={<AntiraidWidget />} />
      </div>
      <More count={COUNTS.moderation} what="moderation commands" />
    </Section>
  );
}

export function GxVoice() {
  return (
    <Section className="gx">
      <GxHead icon="headphones" title={<>Personal channels with <A>VoiceMaster</A></>} lead="Temporary voice channels people make by joining one, and run themselves." />
      <div className="gx-grid gx-grid-3">
        <Card title="Control panel" text="Lock, hide, rename, limit and hand over your channel from the buttons under one message." art={<PanelWidget />} />
        <Card title="Set up in one command" text="It makes the Join to Create channel and posts the panel for you." art={<SetupWidget />} />
        <Card title="Your channel, your rules" text="Trust co-owners, let friends in, set a status, and switch off cameras or the soundboard." art={<ChannelWidget />} />
      </div>
      <More count={COUNTS.voicemaster} what="VoiceMaster commands" />
    </Section>
  );
}

export function GxMusic() {
  return (
    <Section className="gx">
      <GxHead icon="music2" title={<>Music for <A>every server</A></>} lead="Play from a link or a search, and control it from buttons under the player." />
      <div className="gx-grid gx-grid-3">
        <Card title="Queue and player" text="Skip, go back, shuffle, loop and set the volume, with the queue a button away." live art={<PlayerWidget />} />
        <Card title="24/7 channel" text="Give rival a music channel to wait in around the clock. It still plays wherever you are." art={<HomeWidget />} />
        <Card title="Lyrics" text="The words to the song that's playing, or to any song you name." art={<LyricsWidget />} />
      </div>
      <More count={COUNTS.music} what="music commands" />
    </Section>
  );
}

/**
 * The AI section (hesis, 20:09 on 2026-11-26: "add an animation of the command in the website like the others, in the
 * middle of the homepage … a whole 3 animations for all ai commands"): the hero demo's stage with three scenes of its
 * own (AiDemo in ai-demo.tsx: asking, your own key, the website builder), between Music and the smaller features.
 */
export function GxAi() {
  return (
    <Section className="gx hd-sec ai-sec">
      <GxHead icon="think" title={<>An <A>AI</A> that shows its work</>} lead="Ask it anything, as much as you like, with whichever model you pick, or have it build you a website while you watch." />
      <AiDemo />
      <More count={COUNTS.ai} what="AI commands" />
    </Section>
  );
}

const SMALL: [string, string, string][] = [
  ["ticket", "Tickets", "Private support tickets with topics, a claim button and saved transcripts."],
  ["layers", "Logging", "Messages, members, roles, voice and more, each to its own channel."],
  ["chart", "Levels", "Members level up as they talk, with roles as rewards."],
  ["gift", "Giveaways", "Run giveaways with buttons or reactions, requirements and rerolls."],
  ["search", "Search", "Google, Wikipedia, anime, TV, books and recipes, right in chat."],
  ["eye", "Snipe", "Bring back the last deleted or edited message, or a removed reaction."],
  ["game", "Games", "Tic-tac-toe, trivia, scramble, fast type and more with your friends."],
  ["mail", "Autoresponders", "Automatic replies when a message matches a trigger."],
  ["cash", "Shops", "Sell bundles in your server, with orders lined up in a queue your staff work through."],
  ["trophy", "Swear jar", "Counts every swear and ranks who swears most. Nobody gets told off."],
  ["bell", "Bump reminder", "A ping when it's time to bump the server again, and a thank-you after."],
  ["counting", "Counters", "Channels whose names show your server's numbers, kept up to date."],
  ["image", "Image editing", "Resize, crop, blur, deepfry and dozens more on any picture."],
  ["globe", "Translate", "Translate any message into another language."],
];
/** The arc's seven places, from the left: across, down from the top, size of the bubble, how bright. */
const ARC: Record<number, [number, number, number, number]> = {
  [-4]: [-4, 196, 34, 0], [-3]: [6, 150, 42, .45], [-2]: [20, 88, 54, .65], [-1]: [35, 42, 66, .85],
  0: [50, 22, 86, 1], 1: [65, 42, 66, .85], 2: [80, 88, 54, .65], 3: [94, 150, 42, .45], 4: [104, 196, 34, 0],
};

/**
 * "Countless more features" since 23:04 on 2026-11-25 (hesis, screenshots of bleed.bot's: an arc of round icons over
 * the heading, then the features as big cards; "make them switch in an animation like switching places to the
 * front"). The arc shows the feature in front and its neighbours; every few seconds the front card drops away to the
 * back of the deck, the next one comes forward, and the icons slide one place along the arc to follow. A tap on the
 * deck moves it on. It only turns while on screen and the tab is in front, and not at all with reduced motion.
 */
export function GxMore({ commands }: { commands: number }) {
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const seen = useRef(false);
  const held = useRef(false);
  const N = SMALL.length;
  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => { seen.current = Boolean(entry?.isIntersecting); }, { threshold: 0.25 });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (seen.current && !document.hidden && !held.current) setAt((n) => (n + 1) % N);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [N]);
  const ring = (i: number) => { let d = (((i - at) % N) + N) % N; if (d > N / 2) d -= N; return d; };
  const deck = (i: number) => (((i - at) % N) + N) % N;
  return (
    <Section className="gx gx-more-sec">
      <div ref={box}>
        <div className="gx-arc" aria-hidden>
          {SMALL.map(([icon], i) => {
            const d = Math.max(-4, Math.min(4, ring(i)));
            const [x, y, size, glow] = ARC[d]!;
            return <span key={icon} data-front={d === 0 || undefined} style={{ left: x * 5.4, top: y, width: size, height: size, opacity: glow }}><BotIcon name={icon} /></span>;
          })}
        </div>
        <GxHead icon="sparkle2" title={<>Countless <A>more features</A></>} lead="Everything else a server needs, so you never add another bot for one more thing." />
        <div
          className="gx-deck"
          role="button"
          tabIndex={0}
          aria-label={`${SMALL[at]![1]}: ${SMALL[at]![2]} Press for the next feature.`}
          onClick={() => setAt((n) => (n + 1) % N)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setAt((n) => (n + 1) % N); } }}
          onPointerEnter={() => { held.current = true; }}
          onPointerLeave={() => { held.current = false; }}
        >
          {SMALL.map(([icon, title, text], i) => {
            const k = deck(i);
            const place = k === 0 ? "0" : k === 1 ? "1" : k === 2 ? "2" : k === N - 1 ? "out" : "away";
            return (
              <article key={title} className="gx-deck-card" data-k={place} aria-hidden={k !== 0 || undefined}>
                <span className="gx-small-icon"><BotIcon name={icon} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            );
          })}
        </div>
        <div className="gx-deck-dots" aria-hidden>{SMALL.map((_, i) => <i key={i} data-on={i === at || undefined} />)}</div>
      </div>
      <div className="gx-count">
        <i aria-hidden /><p>Over <A>{fmt(Math.floor(commands / 100) * 100)}</A> commands</p><i aria-hidden />
      </div>
      <More count={COUNTS.all} what="commands" />
    </Section>
  );
}

/** The last call: a small grey line, the big one, and the button. */
export function GxClosing() {
  return (
    <Section className="gx">
      <div className="gx-closing">
        <i className="gx-closing-glow" aria-hidden />
        <p className="gx-closing-small">Free to add, and set up in a minute.</p>
        <h2 className="gx-closing-big">Get <A>rival</A> in your server today.</h2>
        <a href={INVITE_URL} className="hv-btn hv-btn-main gx-closing-btn"><DiscordIcon aria-hidden /> Get started</a>
      </div>
      <SupportQr className="sq-home" />
    </Section>
  );
}
