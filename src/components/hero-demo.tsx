// The demo in the homepage hero (hesis, 03:20 on 2026-11-23): a command is typed and sent, the panel rival
// really posts appears with an arrow at what to press, the settings slide in from the right and push the
// panel away, someone changes something in them, the panel comes back changed with arrows at what is new.
// A line of commentary above says what is happening, and can be listened to.
//
// Three scenes: tickets, giveaways, VoiceMaster. Everything drawn here copies what the bot sends (the
// bot's modules/tickets/commands/ticket.js, modules/giveaways/commands/giveaway.js and settings.js,
// modules/voicemaster/interface.js): the same wording, the same order, the same buttons, and rival's own
// icons (public/images/icons/bot, copied from the bot's assets/icons). If the bot's panels change, change
// them here too. Only the cards are drawn: no avatar and no name over them, just who ran which command
// and an arrow from that line to the card. A panel taller than the stage is scrolled, as in a chat.
//
// The voice is nine short clips in public/audio/demo (<scene>-<beat>.mp3), made once with the open-source
// Kokoro speech model (Apache 2.0, voice "af_heart") from the SAY lines below. If a line here changes, its
// clip has to be made again or the voice will say the old words.
//
// The stage, the pointer, the arrows and Discord's pieces are shared: Demo plays any list of scenes, and the
// AI section's three (src/components/ai-demo.tsx) are built from the same parts.
import { ChevronDown, CornerDownLeft, ExternalLink, Eye, Hash, Plus, Volume2, VolumeX } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";

/* ------------------------------------------------------------------ what is on screen */

export type View = {
  /** What is written in the message box. */
  typed: string;
  /** The send key, lit while it is pressed. */
  enter: boolean;
  /** The panel has been posted. */
  posted: boolean;
  /** Which side shows: the panel, or the settings that push it away. */
  side: "panel" | "config";
  /** The panel as first posted (0) or after the change (1). */
  v: 0 | 1;
  /** The settings before the change (0) or after it (1). */
  cfg: 0 | 1;
  /** Tickets: how many commands have been run on the settings side. */
  log: number;
  /** A dropdown: shut (0) or open (1). */
  sel: 0 | 1;
  /** Giveaways: how many people have entered. */
  n: number;
  /** What the pointer is on, and whether it is pressing. */
  tap: string | null;
  down: boolean;
  /** Which arrows show. */
  marks: string[];
  /** How far each side is scrolled: 0 is its top, 1 its bottom. */
  ps: number;
  cs: number;
};
const BASE: View = { typed: "", enter: false, posted: false, side: "panel", v: 0, cfg: 0, log: 0, sel: 0, n: 0, tap: null, down: false, marks: [], ps: 1, cs: 0 };

export type Frame = [Partial<View>, number];
/** A command written a letter at a time, then the send key pressed. */
export const typing = (command: string): Frame[] => [
  ...Array.from(command, (_, i): Frame => [{ typed: command.slice(0, i + 1) }, 30 + (i % 3) * 10]),
  [{ enter: true }, 280],
];
/** The pointer comes in from the corner, lands on something and presses it. */
export const press = (target: string): Frame[] => [[{ tap: "rest", down: false }, 140], [{ tap: target }, 720], [{ down: true }, 190]];

export type Env = { ends: string };
export type Mark = { at: string; place: "right" | "above" | "below"; label: string };
export type Scene = {
  /** Also the name of its voice clips: public/audio/demo/<id>-<beat>.mp3. */
  id: string;
  label: string;
  /** The commentary, one line per beat. The clips in public/audio/demo say exactly these. */
  say: [string, string, string];
  beats: [Frame[], Frame[], Frame[]];
  marks: Record<string, Mark>;
  panel: (view: View, env: Env) => ReactNode;
  config: (view: View) => ReactNode;
};

/* ------------------------------------------------------------------ Discord's pieces */

export const E = ({ n }: { n: string }) => <img className="dm-e" src={`/images/icons/bot/${n}.png`} alt="" decoding="async" />;

export function Btn({ icon, tone, off, t, link, children }: { icon?: string; tone?: "green" | "red" | "blue"; off?: boolean; t?: string; link?: boolean; children?: ReactNode }) {
  return <span className="dm-btn" data-tone={tone} data-off={off || undefined} data-t={t} data-bare={children ? undefined : ""}>{icon && <E n={icon} />}{children}{link && <ExternalLink aria-hidden />}</span>;
}
export function Sel({ t, open, hint, children }: { t?: string; open?: boolean; hint?: boolean; children: ReactNode }) {
  return <span className="dm-sel" data-t={t} data-open={open || undefined} data-hint={hint || undefined}><span>{children}</span><ChevronDown aria-hidden /></span>;
}
export function Opts({ items }: { items: { t?: string; icon?: string; label: string; hint?: string; on?: boolean }[] }) {
  return (
    <span className="dm-opts">
      {items.map((item) => (
        <span key={item.label} className="dm-opt" data-t={item.t} data-on={item.on || undefined}>
          {item.icon && <E n={item.icon} />}
          <span><b>{item.label}</b>{item.hint && <small>{item.hint}</small>}</span>
        </span>
      ))}
    </span>
  );
}
/**
 * What rival answers a command with: only the card itself, no picture and no name over it (hesis, 03:38 on
 * 2026-11-23: "remove the bot logo and name, I literally just want the embed content; an arrow pointing from
 * 'hesis used /command' to the embed"). The line above says who ran what, and an arrow runs from it to the card.
 */
export function Msg({ used, only, children }: { used: string; only?: boolean; children: ReactNode }) {
  return (
    <div className="dm-msg">
      <p className="dm-used">
        <svg viewBox="0 0 30 36" fill="none" aria-hidden><path className="dm-flow-line" d="M27 9C14 9 9 15 9 30" /><path className="dm-flow-head" d="M3 23l6 9 6-9" /></svg>
        <span><b className="dm-user">hesis</b> used <b>{used}</b></span>
      </p>
      {children}
      {only && <Only />}
    </div>
  );
}
/** Discord's own line under an answer that only the person who asked can see. */
export const Only = () => <p className="dm-only"><Eye aria-hidden /> Only you can see this</p>;
/** rival's short "done" answer. */
export const Done = ({ children }: { children: ReactNode }) => <div className="dm-embed"><p><E n="check2" /> {children}</p></div>;

/* ------------------------------------------------------------------ the three scenes */

const VM: Record<string, [label: string, what: string]> = {
  lock: ["Lock", "the voice channel"], unlock: ["Unlock", "the voice channel"], ghost: ["Ghost", "the voice channel"], reveal: ["Reveal", "the voice channel"],
  claim: ["Claim", "the voice channel"], info: ["View channel information", ""], increase: ["Increase", "the user limit"], decrease: ["Decrease", "the user limit"],
  rename: ["Rename", ""], delete: ["Delete", ""],
};
const VM_SHOWN = ["lock", "unlock", "ghost", "reveal", "claim", "info", "increase", "decrease", "rename", "delete"];
const VM_LEGEND = ["lock", "unlock", "ghost", "reveal", "rename", "claim", "increase", "decrease", "delete", "info"];
const rows = <T,>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

const HERO_SCENES: Scene[] = [
  {
    id: "tickets",
    label: "Tickets",
    say: [
      "One command posts a ticket panel. Members press the button, and rival opens a private channel with your staff.",
      "Need more than one queue? Add a topic with one more command, then swap the button for a dropdown.",
      "rival edits the same panel in place. Members pick a topic, and your staff claim, save or close each ticket with a button.",
    ],
    marks: {
      open: { at: "open", place: "right", label: "Opens a private channel" },
      topics: { at: "topics", place: "below", label: "New: pick a topic" },
    },
    beats: [
      [[{}, 500], ...typing("/ticket setup"), [{ typed: "", enter: false, posted: true }, 1100], [{ marks: ["open"] }, 3200]],
      [
        [{ marks: [], side: "config" }, 900],
        ...typing("/ticket topic add Billing"), [{ typed: "", enter: false, log: 1 }, 1000],
        ...typing("/ticket picker menu"), [{ typed: "", enter: false, log: 2 }, 1500],
      ],
      [[{ side: "panel", v: 1 }, 1100], [{ marks: ["topics"] }, 1300], ...press("topics"), [{ down: false, sel: 1, marks: [] }, 700], [{ tap: null }, 2400]],
    ],
    panel: (view, env) => (
      <Msg used="/ticket setup">
        <div className="dm-box">
          <h4 className="dm-h2"><E n="ticket2" /> Support</h4>
          <p>Pick an option below and a private channel opens for you. Fill in the form with as much detail as you can — the more we know upfront, the faster we can help.</p>
          <hr />
          {view.v === 0
            ? <div className="dm-btns"><Btn icon="ticket" t="open">Support</Btn></div>
            : (
              <div className="dm-new">
                <Sel t="topics" open={view.sel === 1} hint>Select an option to get help</Sel>
                {view.sel === 1 && <Opts items={[{ icon: "chevron", label: "Support", hint: "General help" }, { icon: "chevron", label: "Billing" }]} />}
              </div>
            )}
        </div>
      </Msg>
    ),
    config: (view) => (
      <>
        {view.log >= 1 && <Msg used="/ticket topic add Billing"><Done>Added <b>Billing</b>.</Done></Msg>}
        {view.log >= 2 && <Msg used="/ticket picker menu"><Done>The panel shows the topic dropdown.</Done></Msg>}
      </>
    ),
  },
  {
    id: "giveaways",
    label: "Giveaways",
    say: [
      "Start a giveaway in one line: how long, how many winners, and the prize. Members press Enter to join.",
      "Open the settings to change how people enter. A button, a reaction, or both. It saves as you tap.",
      "Your next giveaway takes both. When time is up, rival draws the winners and announces them for you.",
    ],
    marks: {
      enter: { at: "enter", place: "above", label: "Press to join" },
      how: { at: "how", place: "right", label: "New" },
      react: { at: "react", place: "right", label: "rival adds the reaction" },
    },
    beats: [
      [
        [{}, 500], ...typing("/giveaway start 1d 1 Nitro"), [{ typed: "", enter: false, posted: true }, 1100], [{ marks: ["enter"] }, 1300],
        ...press("enter"), [{ down: false, n: 1, marks: [] }, 600], [{ tap: null }, 1700],
      ],
      [
        [{ marks: [] }, 200], ...typing("/giveaway config"), [{ typed: "", enter: false, side: "config", cs: 0 }, 1300], [{ cs: 0.45 }, 800],
        ...press("entry"), [{ down: false, sel: 1, cs: 0.8 }, 900], [{ tap: "both" }, 700], [{ down: true }, 190],
        [{ down: false, sel: 0, cfg: 1, tap: null }, 900], [{ cs: 0 }, 2000],
      ],
      [[{}, 200], ...typing("/giveaway start 1d 1 Nitro"), [{ typed: "", enter: false, side: "panel", v: 1, n: 0 }, 1300], [{ marks: ["how", "react"] }, 3600]],
    ],
    panel: (view, env) => (
      <Msg used="/giveaway start 1d 1 Nitro">
        <div className="dm-box">
          <h4 className="dm-h2"><E n="gift" /> Nitro</h4>
          <hr />
          <p>Ends <span className="dm-ts">in a day</span> · <span className="dm-ts">{env.ends}</span></p>
          <p className="dm-gap">
            <E n="crown" /> <b>Hosted by:</b> <span className="dm-at">@hesis</span><br />
            <E n="members" /> <b>Entries:</b> <code>{view.n}</code><br />
            <E n="trophy" /> <b>Winners:</b> <code>1</code>
          </p>
          {view.v === 1 && <p className="dm-gap"><span className="dm-fresh" data-t="how">Press <b>Enter</b> or react with 🎉</span></p>}
          <div className="dm-btns"><Btn icon="gift" t="enter">Enter ({view.n})</Btn><Btn>View entries</Btn></div>
        </div>
        {view.v === 1 && <p className="dm-reacts"><span className="dm-react" data-t="react">🎉 <b>1</b></span></p>}
      </Msg>
    ),
    config: (view) => (
      <Msg used="/giveaway config">
        <div className="dm-box">
          <h4 className="dm-h2"><E n="gift" /> Giveaway settings</h4>
          <p className="dm-sub">Setup · changes save as you make them</p>
          <p className="dm-gap">
            <span className={view.cfg ? "dm-fresh" : undefined}><b>Entry:</b> {view.cfg ? <><E n="sparkle2" /> Button and reaction · react with 🎉</> : <><E n="radio" /> Button</>}</span><br />
            <b>Results:</b> <E n="chat" /> Message in the giveaway’s own channel<br />
            <b>Ping on start:</b> <b>nobody</b><br />
            <b>Defaults:</b> <b>1</b> winner · <b>1d</b><br />
            <b>Leaving:</b> <b>On</b> (press Enter again to leave) · <b>DM winners:</b> <b>On</b>
          </p>
          <hr />
          <div className="dm-btns"><Btn icon="settings" off>Setup</Btn><Btn icon="lock">Requirements</Btn><Btn icon="chat">Messages</Btn><Btn icon="reset" tone="red">Reset</Btn></div>
          <Sel t="entry" open={view.sel === 1}>{view.cfg ? <><E n="sparkle2" /> Entry: Button and reaction</> : <><E n="radio" /> Entry: Button</>}</Sel>
          {view.sel === 1 && (
            <Opts items={[
              { icon: "radio", label: "Entry: Button", hint: "People press Enter on the giveaway", on: true },
              { icon: "confetti", label: "Entry: Reaction", hint: "People react with the emoji to enter" },
              { t: "both", icon: "sparkle2", label: "Entry: Button and reaction", hint: "Either one counts, once" },
            ]} />
          )}
          <Sel><E n="chat" /> Result: Message</Sel>
          <Sel hint>Post results in… (empty = the giveaway’s channel)</Sel>
          <Sel hint>Ping a role when a giveaway starts…</Sel>
          <div className="dm-btns"><Btn icon="smile">Emoji: 🎉</Btn><Btn icon="trophy">Winners &amp; time</Btn><Btn icon="check2" tone="green">Leaving: On</Btn><Btn icon="check2" tone="green">DM winners: On</Btn></div>
        </div>
      </Msg>
    ),
  },
  {
    id: "voicemaster",
    label: "VoiceMaster",
    say: [
      "VoiceMaster gives every member a voice channel of their own, and one panel to lock it, hide it or rename it.",
      "Not a fan of icon buttons? Open the config and pick another style: named buttons, a dropdown, or reactions.",
      "The panel that's already posted changes straight away. Nothing to repost, and nothing to set up twice.",
    ],
    marks: {
      controls: { at: "controls", place: "below", label: "One tap each" },
      named: { at: "named", place: "below", label: "New: names on every button" },
    },
    beats: [
      [[{ ps: 0 }, 500], ...typing("/voicemaster setup"), [{ typed: "", enter: false, posted: true }, 1900], [{ ps: 1 }, 1300], [{ marks: ["controls"] }, 2600]],
      [
        [{ marks: [] }, 200], ...typing("/voicemaster config"), [{ typed: "", enter: false, side: "config", cs: 0 }, 1500],
        ...press("style"), [{ down: false, sel: 1, cs: 1 }, 1000], [{ tap: "labels" }, 700], [{ down: true }, 190],
        [{ down: false, sel: 0, cfg: 1, tap: null }, 800], [{ cs: 0 }, 2000],
      ],
      [[{ side: "panel", v: 1, ps: 1 }, 1300], [{ marks: ["named"] }, 4200]],
    ],
    panel: (view, env) => (
      <Msg used="/voicemaster setup">
        <div className="dm-box" style={{ "--acc": "#c182a2" } as CSSProperties}>
          <h4 className="dm-h2">VoiceMaster Interface</h4>
          <p>Join <span className="dm-at"><Volume2 aria-hidden /> Join to create</span> to create your own voice channel, then manage it with the buttons below.</p>
          <hr />
          <div className="dm-sec">
            <div className="min-w-0">
              <h5 className="dm-h3">Button Usage</h5>
              <div className="dm-quote">{VM_LEGEND.map((key) => <p key={key}><E n={`vm_${key}`} /> — <code>{VM[key]![0]}</code> {VM[key]![1]}</p>)}</div>
            </div>
            <img className="dm-thumb dm-thumb-cat" src="/images/brand/rival-avatar-256.webp?v=1" alt="" aria-hidden draggable={false} />
          </div>
          <hr />
          {view.v === 0
            ? <div className="dm-grid" data-t="controls">{rows(VM_SHOWN, 5).map((row) => <div key={row[0]} className="dm-btns">{row.map((key) => <Btn key={key} icon={`vm_${key}`} />)}</div>)}</div>
            : (
              <div className="dm-grid dm-new" data-t="named">
                {rows(VM_SHOWN, 3).map((row) => (
                  <div key={row[0]} className="dm-btns">
                    {row.map((key) => <Btn key={key} icon={`vm_${key}`} {...(key === "delete" ? { tone: "red" as const } : {})}>{key === "info" ? "Info" : VM[key]![0]}</Btn>)}
                  </div>
                ))}
              </div>
            )}
        </div>
      </Msg>
    ),
    config: (view) => (
      <Msg used="/voicemaster config">
        <div className="dm-box">
          <h4 className="dm-h2"><E n="settings" /> VoiceMaster config</h4>
          <p className="dm-sub">Every change is applied to the posted panel straight away.</p>
          <p className="dm-gap">
            <span className={view.cfg ? "dm-fresh" : undefined}><b>Style:</b> {view.cfg ? "Buttons (with names)" : "Buttons (icons)"}</span><br />
            <b>Title:</b> VoiceMaster Interface<br />
            <b>Description:</b> Join {"{channel}"} to create your own voice channel, then manage it with the buttons below.<br />
            <b>Colour:</b> <code>#c182a2</code> · <b>Picture:</b> rival&rsquo;s cat · <b>Legend:</b> shown<br />
            <b>Controls (10):</b> {VM_SHOWN.map((key) => <E key={key} n={`vm_${key}`} />)}<br />
            <b>Panel:</b> <span className="dm-at"><Hash aria-hidden /> voice-controls</span><br />
            <b>Leaderboard:</b> not posted
          </p>
          <hr />
          <Sel t="style" open={view.sel === 1}>{view.cfg ? "Buttons (with names)" : "Buttons (icons)"}</Sel>
          {view.sel === 1 && (
            <Opts items={[
              { label: "Buttons (icons)", hint: "Icon buttons with a legend above", on: true },
              { t: "labels", label: "Buttons (with names)", hint: "Each button shows its name" },
              { label: "Dropdown menu", hint: "One menu with every control" },
              { label: "Reactions", hint: "Members react to the message (no forms or pickers)" },
            ]} />
          )}
          <Sel>Lock, Unlock, Ghost, Reveal, Claim and 5 more</Sel>
        </div>
      </Msg>
    ),
  },
];

/* ------------------------------------------------------------------ arrows and the pointer */

/** Where something marked data-t sits inside its side of the stage. */
function useSpot(host: RefObject<HTMLDivElement | null>, at: string | null, rev: unknown) {
  const [spot, setSpot] = useState<{ left: number; right: number; top: number; bottom: number } | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const box = host.current;
      const el = at ? box?.querySelector<HTMLElement>(`[data-t="${at}"]`) : null;
      if (!box || !el) return setSpot(null);
      const a = el.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      setSpot({ left: a.left - b.left, right: a.right - b.left, top: a.top - b.top, bottom: a.bottom - b.top });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [host, at, rev]);
  return spot;
}

/** An arrow drawn towards something, with a word or two beside it. */
function Arrow({ host, mark, rev }: { host: RefObject<HTMLDivElement | null>; mark: Mark; rev: unknown }) {
  const spot = useSpot(host, mark.at, rev);
  if (!spot) return null;
  const style = mark.place === "right" ? { left: spot.right, top: (spot.top + spot.bottom) / 2 } : { left: spot.right, top: mark.place === "above" ? spot.top : spot.bottom };
  return (
    <span className="hd-mark" data-place={mark.place} style={style} aria-hidden>
      <svg viewBox="0 0 46 30" fill="none">
        {mark.place === "right" && <><path className="hd-mark-line" d="M43 6C31 3 17 6 6 15" /><path className="hd-mark-head" d="M15 8l-10 8 12 3" /></>}
        {mark.place === "above" && <><path className="hd-mark-line" d="M6 4C22 3 34 10 38 25" /><path className="hd-mark-head" d="M29 18l9 8 5-11" /></>}
        {mark.place === "below" && <><path className="hd-mark-line" d="M4 24C20 26 33 19 38 5" /><path className="hd-mark-head" d="M29 11l9-7 5 11" /></>}
      </svg>
      <b>{mark.label}</b>
    </span>
  );
}

/** The pointer: a ring that travels to what is pressed and dips when it presses. */
function Pointer({ host, at, down, rev }: { host: RefObject<HTMLDivElement | null>; at: string; down: boolean; rev: unknown }) {
  const spot = useSpot(host, at, rev);
  if (!spot) return null;
  return <i className="hd-tap" data-down={down || undefined} style={{ left: (spot.left + spot.right) / 2, top: (spot.top + spot.bottom) / 2 }} aria-hidden />;
}

/** One side of the stage: its messages, scrolled to where the story is, with the arrows and the pointer over them. */
function Side({ shown, scroll, view, marks, children }: { shown: boolean; scroll: number; view: View; marks: Record<string, Mark>; children: ReactNode }) {
  const pane = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  // What is taller than the stage is scrolled: 0 shows its top, 1 its bottom (where a chat sits).
  useLayoutEffect(() => {
    const over = Math.max(0, (inner.current?.offsetHeight ?? 0) - (pane.current?.clientHeight ?? 0));
    setShift(over * (1 - scroll));
  });
  const rev = `${view.v}${view.cfg}${view.log}${view.sel}${view.n}${view.posted}`;
  return (
    <div ref={pane} className="hd-pane" inert={!shown}>
      <div ref={inner} className="hd-inner" style={{ transform: `translateY(${shift}px)` }}>
        {children}
        <i className="hd-rest" data-t="rest" aria-hidden />
        {shown && view.marks.map((id) => marks[id] && <Arrow key={id} host={inner} mark={marks[id]!} rev={rev} />)}
        {shown && view.tap && <Pointer host={inner} at={view.tap} down={view.down} rev={rev} />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the demo */

const clip = (scene: Scene, beat: number) => `/audio/demo/${scene.id}-${beat}.mp3`;
/** Sent when one demo's voice is turned on, so another demo on the page stops talking. */
const VOICE_EVENT = "bounty:demo-voice";

export const HeroDemo = () => <Demo scenes={HERO_SCENES} />;

/** Plays `scenes` in turn, or the one picked from its tabs. */
export function Demo({ scenes }: { scenes: Scene[] }) {
  const [at, setAt] = useState({ scene: 0, run: 0 });
  const [beat, setBeat] = useState(0);
  const [view, setView] = useState<View>(BASE);
  const [voice, setVoice] = useState(false);
  const [env, setEnv] = useState<Env>({ ends: "" });
  const root = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const voiceOn = useRef(false);
  const seen = useRef(false);
  const scene = scenes[at.scene]!;

  // When the giveaway ends (a day from now), worked out once in the browser (never on the server).
  useEffect(() => {
    const now = new Date();
    const end = new Date(now.getTime() + 86_400_000);
    setEnv({ ends: end.toLocaleString([], { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" }) });
    audio.current = new Audio();
    audio.current.preload = "auto";
    // It only plays while it is on screen and the tab is in front.
    const io = new IntersectionObserver(([entry]) => { seen.current = Boolean(entry?.isIntersecting); }, { threshold: 0.25 });
    if (root.current) io.observe(root.current);
    // Two demos never talk at once: when another one's voice is turned on, this one's goes off.
    const quiet = (event: Event) => {
      if ((event as CustomEvent).detail === root.current || !voiceOn.current) return;
      voiceOn.current = false;
      setVoice(false);
      audio.current?.pause();
    };
    window.addEventListener(VOICE_EVENT, quiet);
    return () => { io.disconnect(); window.removeEventListener(VOICE_EVENT, quiet); audio.current?.pause(); };
  }, []);

  // Plays one scene: each beat's frames in turn, and when the voice is on, the next beat waits for it to finish.
  useEffect(() => {
    let dead = false;
    let timer = 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sleep = (ms: number) => new Promise<void>((done) => { timer = window.setTimeout(done, ms); });
    const speak = (index: number) => new Promise<void>((done) => {
      const player = audio.current;
      if (!voiceOn.current || !player) return done();
      const url = clip(scene, index);
      const finish = () => { player.removeEventListener("ended", finish); player.removeEventListener("error", finish); player.removeEventListener("pause", finish); done(); };
      player.addEventListener("ended", finish);
      player.addEventListener("error", finish);
      player.addEventListener("pause", finish);
      // The tap that turned the voice on has already started the first clip: leave it playing.
      if (!(player.src.endsWith(url) && !player.paused)) {
        player.src = url;
        player.play().catch(finish);
      }
      window.setTimeout(finish, 14_000);
    });
    void (async () => {
      setView(BASE);
      for (let index = 0; index < scene.beats.length; index += 1) {
        while (!dead && (!seen.current || document.hidden)) await sleep(300);
        if (dead) return;
        setBeat(index);
        const spoken = speak(index);
        for (const [patch, ms] of scene.beats[index]!) {
          if (dead) return;
          setView((now) => ({ ...now, ...patch }));
          // With reduced motion nothing is typed out: the whole command is there at once.
          const keys = Object.keys(patch);
          await sleep(still && keys.length === 1 && keys[0] === "typed" ? 0 : ms);
        }
        await spoken;
        if (dead) return;
        await sleep(voiceOn.current ? 500 : 300);
      }
      if (!dead) setAt((now) => ({ scene: (now.scene + 1) % scenes.length, run: now.run + 1 }));
    })();
    return () => { dead = true; window.clearTimeout(timer); };
  }, [at, scene, scenes.length]);

  const pick = (index: number) => {
    audio.current?.pause();
    if (voiceOn.current && audio.current) {
      audio.current.src = clip(scenes[index]!, 0);
      void audio.current.play().catch(() => undefined);
    }
    setAt((now) => ({ scene: index, run: now.run + 1 }));
  };
  const toggleVoice = () => {
    const next = !voice;
    voiceOn.current = next;
    setVoice(next);
    if (!next) return audio.current?.pause();
    // The music player, if a song is on, stops for it (site-music.tsx listens for this), and so does another demo's voice.
    window.dispatchEvent(new Event("bounty:hush"));
    window.dispatchEvent(new CustomEvent(VOICE_EVENT, { detail: root.current }));
    // Started inside the tap itself, which is what phones need before a page may play sound; the scene
    // then starts over so the voice and the picture go together.
    if (audio.current) {
      audio.current.src = clip(scene, 0);
      void audio.current.play().catch(() => undefined);
    }
    setAt((now) => ({ ...now, run: now.run + 1 }));
  };

  return (
    <div ref={root} className="hd">
      <div className="hd-tabs" role="tablist" aria-label="What to see">
        {scenes.map((item, index) => (
          <button key={item.id} type="button" role="tab" aria-selected={index === at.scene} data-on={index === at.scene || undefined} onClick={() => pick(index)}>{item.label}</button>
        ))}
      </div>
      <div className="hd-say">
        <button type="button" className="hd-voice" aria-pressed={voice} aria-label={voice ? "Turn the voice off" : "Listen to this"} title={voice ? "Turn the voice off" : "Listen to this"} onClick={toggleVoice}>
          {voice ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
        </button>
        <p key={`${scene.id}-${beat}`} className="hd-line">{scene.say[beat]}</p>
      </div>
      <div className="hd-stage" aria-hidden>
        <div key={`${scene.id}-${at.run}`} className="hd-track" data-side={view.side}>
          <Side shown={view.side === "panel"} scroll={view.ps} view={view} marks={scene.marks}>{view.posted && scene.panel(view, env)}</Side>
          <Side shown={view.side === "config"} scroll={view.cs} view={view} marks={scene.marks}>{view.posted && scene.config(view)}</Side>
        </div>
      </div>
      <div className="hz-input hd-input" aria-hidden>
        <span className="hz-plus"><Plus /></span>
        {view.typed
          ? <span className="hz-typed"><span className="hd-typed">{view.typed}<i className="hz-caret" /></span></span>
          : <span className="hz-place"><i className="hz-caret" />Message #general</span>}
        <span className="hz-enter" data-on={view.enter || undefined}><CornerDownLeft /></span>
      </div>
    </div>
  );
}
