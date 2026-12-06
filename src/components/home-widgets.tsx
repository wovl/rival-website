// The pictures inside the homepage's feature cards (wb-* styles, near the end of styles.css). Simple and quiet, in the
// style hesis liked on bleed.bot (10:47 on 2026-11-30: "simple but look good"), but rival's own ideas, not copies
// of bleed's (11:47: "not 1:1 with bleed's, same style of stuff, just generally a bit different"):
//   automod      a few chat lines going past, one struck out with a "removed" tag
//   fake perms   a role pill with three permission switches under it
//   antinuke     the server's channels as a grid of tiles; one is knocked out and put back
//   antiraid     people walking through a dashed gate; the ones that fail the checks turn back
//   panel        the control panel as Discord shows it, buttons inside a message, the bot's own icons
//   setup        the command, then three steps left to right
//   your channel a voice call with the team's own pictures, one speaking at a time
//   queue        the cover turning like a record, title, artist and a bar (tap to play the 30-second preview)
//   24/7         a ring that goes all the way round, with a small equaliser inside
//   lyrics       lines as bars, centred, the one being sung brighter and bigger
// No chat boxes, chips to press, inputs or captions. They move a little and stand still with reduced motion.
import { useQuery } from "@tanstack/react-query";
import { Check, Hash, Loader2, Music, Pause, Play, SkipBack, SkipForward, Volume2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { songPreview, topSongs, widgetLyrics, type Song } from "@/lib/music.functions";
import { PREFIX } from "@/lib/site";

export function useOnScreen<T extends Element>(margin = "0px") {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(Boolean(e?.isIntersecting)), { rootMargin: margin, threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, on] as const;
}
const mask = (name: string): CSSProperties => ({ WebkitMaskImage: `url(/images/icons/bot/${name}.png)`, maskImage: `url(/images/icons/bot/${name}.png)` });
const v = (vars: Record<string, string | number>) => vars as CSSProperties;

/* ------------------------------------------------------------------ moderation */

/** Chat lines going past; the third is struck out and tagged as removed by the invite filter. */
export function AutomodWidget() {
  return (
    <div className="wb wb-am" aria-hidden>
      <p className="wb-am-head"><Hash />general</p>
      {[62, 44, 70, 38].map((w, i) => (
        <div key={i} className="wb-am-line" data-bad={i === 2 || undefined} style={v({ "--w": `${w}%`, "--d": `${i * 0.35}s` })}>
          <i className="wb-am-av" /><span><b /><i /></span>
          {i === 2 && <em><X />invite link</em>}
        </div>
      ))}
    </div>
  );
}

/** A role pill and three of rival's permissions as switches under it, two on and one off. */
export function FakePermsWidget() {
  const perms: [string, boolean][] = [["Ban members", true], ["Kick members", true], ["Manage messages", false]];
  return (
    <div className="wb wb-fp" aria-hidden>
      <span className="wb-fp-role"><i />@Helpers</span>
      <div className="wb-fp-list">
        {perms.map(([name, on], i) => <p key={name} data-on={on || undefined} style={v({ "--d": `${i * 0.25}s` })}>{name}<i /></p>)}
      </div>
    </div>
  );
}

/** The server's channels as tiles; one is knocked out, flashes red, and is put back. */
export function AntinukeWidget() {
  return (
    <div className="wb wb-nk" aria-hidden>
      <div className="wb-nk-grid">
        {Array.from({ length: 24 }, (_, i) => <i key={i} data-hit={i === 9 || i === 16 || undefined} style={v({ "--d": i === 16 ? "2.6s" : "0s" })} />)}
      </div>
      <p className="wb-nk-tag"><Check />Put back from backup</p>
    </div>
  );
}

/** People walking up to a dashed gate; the red ones (too new, no picture) turn back. */
export function AntiraidWidget() {
  return (
    <div className="wb wb-gate" aria-hidden>
      <i className="wb-gate-line" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="wb-gate-p" data-bad={i === 1 || i === 4 || undefined} style={v({ "--d": `${i * 1.1}s` })}>
          <svg viewBox="0 0 20 20"><circle cx="10" cy="7" r="3.4" /><path d="M3.5 18 C3.5 13 6.5 11 10 11 C13.5 11 16.5 13 16.5 18" /></svg>
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ VoiceMaster */

const KEYS = ["vm_lock", "vm_unlock", "vm_ghost", "vm_reveal", "vm_claim", "vm_info", "vm_rename", "vm_increase", "vm_decrease", "vm_delete"];
/** The panel as it sits in Discord: a message from rival with its ten buttons in two rows. */
export function PanelWidget() {
  return (
    <div className="wb wb-vm" aria-hidden>
      <div className="wb-vm-msg">
        <p className="wb-vm-title"><Volume2 />Voice controls</p>
        <div className="wb-vm-grid">
          {KEYS.map((k, i) => <span key={k} style={v({ "--d": `${i * 0.6}s` })}><i style={mask(k)} /></span>)}
        </div>
      </div>
    </div>
  );
}

/** The command, then three steps from left to right, ending in a tick. */
export function SetupWidget() {
  return (
    <div className="wb wb-su" aria-hidden>
      <code className="wb-su-cmd">{PREFIX}voicemaster setup</code>
      <div className="wb-su-steps">
        {["Category", "Join to create", "Ready"].map((s, i) => (
          <p key={s} data-done={i === 2 || undefined} style={v({ "--d": `${i * 0.8}s` })}><i>{i === 2 ? <Check /> : i + 1}</i>{s}</p>
        ))}
      </div>
    </div>
  );
}

const CREW = [{ name: "hesis", img: "/images/pfp-hesis.jpg" }, { name: "sean", img: "/images/pfp-sean-vc.jpg" }, { name: "aviat", img: "/images/pfp-bane.jpg" }];
/**
 * A voice call in hesis's channel: the team's own pictures. One of them is speaking at a time, picked at random (never
 * the same one twice in a row), for about seven seconds, with Discord's green ring snapping on and off as Discord's does.
 */
export function ChannelWidget() {
  const [talking, setTalking] = useState(0);
  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setTalking((now) => (now + 1 + Math.floor(Math.random() * (CREW.length - 1))) % CREW.length);
    }, 7000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="wb wb-call" aria-hidden>
      <p className="wb-call-name"><Volume2 />hesis's channel</p>
      <div className="wb-call-row">
        {CREW.map((p, i) => <figure key={p.name} data-talking={i === talking || undefined}><img src={p.img} alt="" loading="lazy" /><figcaption>{p.name}</figcaption></figure>)}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ music */

const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
/**
 * The song on top of the live chart as a record: the cover turns while it plays, the title and artist beside it and a
 * thin bar. Tapping the record plays its 30-second preview, and the next one starts when it ends. It asks the site's
 * player to be quiet when it starts ("bounty:hush"), goes quiet when the site's player starts ("bounty:music"), and
 * tells the lyrics card which song it is on ("bounty:widget-song").
 */
export function PlayerWidget() {
  const [box, seen] = useOnScreen<HTMLDivElement>("200px");
  const chart = useQuery({ queryKey: ["music-top"], queryFn: () => topSongs(), enabled: seen, staleTime: 30 * 60_000, retry: 1 });
  const songs: Song[] = useMemo(() => (chart.data ?? []).slice(0, 20), [chart.data]);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pos, setPos] = useState(0);
  const sound = useRef<HTMLAudioElement | null>(null);
  const ask = useRef(0);
  const song = songs[at % Math.max(1, songs.length)];

  const audio = () => {
    if (!sound.current) {
      const a = new Audio();
      a.preload = "auto";
      const real = () => Boolean(a.src) && !a.src.startsWith("data:");
      a.addEventListener("playing", () => { if (real()) setPlaying(true); });
      a.addEventListener("pause", () => setPlaying(false));
      a.addEventListener("timeupdate", () => { if (real() && a.duration > 0) setPos(a.currentTime / a.duration); });
      sound.current = a;
    }
    return sound.current;
  };
  const start = useCallback((n: number) => {
    const s = songs[n];
    if (!s) return;
    const a = audio();
    const mine = ++ask.current;
    setAt(n);
    setLoading(true);
    setPos(0);
    window.dispatchEvent(new Event("bounty:hush"));
    a.src = SILENT;
    void a.play().catch(() => undefined);
    void songPreview({ data: { key: s.key, isrc: s.isrc, title: s.title, artist: s.artist } }).then((url) => {
      if (mine !== ask.current) return;
      setLoading(false);
      if (!url) return;
      a.src = url;
      void a.play().catch(() => undefined);
    }).catch(() => { if (mine === ask.current) setLoading(false); });
  }, [songs]);
  useEffect(() => {
    const a = sound.current;
    if (!a) return;
    const ended = () => { if (a.src && !a.src.startsWith("data:") && a.duration > 2) start((at + 1) % Math.max(1, songs.length)); };
    a.addEventListener("ended", ended);
    return () => a.removeEventListener("ended", ended);
  }, [at, songs.length, start, song]);
  useEffect(() => {
    const quiet = () => sound.current?.pause();
    window.addEventListener("bounty:music", quiet);
    return () => { window.removeEventListener("bounty:music", quiet); sound.current?.pause(); };
  }, []);
  useEffect(() => { if (song) window.dispatchEvent(new CustomEvent("bounty:widget-song", { detail: song })); }, [song]);
  useEffect(() => { window.dispatchEvent(new CustomEvent("bounty:widget-state", { detail: { playing, loading, pos } })); }, [playing, loading, pos]);
  const toggle = () => {
    const a = sound.current;
    if (!a || !a.src || a.src.startsWith("data:")) return start(at);
    if (a.paused) { window.dispatchEvent(new Event("bounty:hush")); void a.play().catch(() => undefined); } else a.pause();
  };
  // The lyrics card's buttons work this card.
  const ctl = useRef<(what: string) => void>(() => undefined);
  ctl.current = (what) => {
    const n = Math.max(1, songs.length);
    if (what === "toggle") toggle();
    else if (what === "next") start((at + 1) % n);
    else if (what === "prev") start((at - 1 + n) % n);
  };
  useEffect(() => {
    const on = (e: Event) => ctl.current(String((e as CustomEvent<string>).detail));
    window.addEventListener("bounty:widget-control", on);
    return () => window.removeEventListener("bounty:widget-control", on);
  }, []);
  return (
    <div ref={box} className="wb wb-rec">
      <button type="button" className="wb-rec-disc" onClick={toggle} disabled={!songs.length} data-playing={playing || undefined}
        aria-label={playing ? "Pause the preview" : `Play a preview of ${song?.title ?? "the song"}`}>
        <span className="wb-rec-cover">{song?.cover ? <img src={song.cover} alt="" loading="lazy" /> : <Music />}</span>
        <span className="wb-rec-btn">{loading ? <Loader2 className="wb-spin" /> : playing ? <Pause /> : <Play />}</span>
      </button>
      <div className="wb-rec-words" key={song?.key ?? "none"}>
        <p className="wb-rec-title">{song?.title ?? (chart.isError ? "The chart didn't load" : "Loading…")}</p>
        <p className="wb-rec-artist">{song?.artist ?? " "}</p>
        <div className="wb-rec-bar"><i style={{ width: `${Math.round(pos * 100)}%` }} /></div>
        <p className="wb-rec-time"><span>{time(pos * 30)}</span><span>{songs.length ? `${at + 1} of ${songs.length}` : ""}</span></p>
      </div>
    </div>
  );
}

/** A ring that goes all the way round, "24/7" in the middle and a small equaliser under it. */
export function HomeWidget() {
  return (
    <div className="wb wb-ring" aria-hidden>
      <div className="wb-ring-dial">
        <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" className="wb-ring-track" /><circle cx="60" cy="60" r="54" className="wb-ring-run" /></svg>
        <b>24/7</b>
        <span className="wb-ring-eq">{[0, 1, 2, 3, 4].map((i) => <i key={i} style={v({ "--d": `${i * 0.18}s` })} />)}</span>
      </div>
    </div>
  );
}

/**
 * Live lyrics, laid out like a phone's now-playing card (hesis, 02:53 on 2026-12-03, from a screenshot): the song's
 * cover tinting the whole card, the cover, title and artist on top with previous / play / next and the time, then
 * the words centred under them, the line being sung bright and the next two fading out in a blur. It is the same
 * song as the record card beside it ("bounty:widget-song"), and its buttons work that card ("bounty:widget-control").
 * The words are the song's first lines with their own timings from LRCLIB (widgetLyrics), stepping on by
 * themselves while the card is on screen; with no timed words it shows the song alone.
 */
export function LyricsWidget() {
  const [box, seen] = useOnScreen<HTMLDivElement>("200px");
  const chart = useQuery({ queryKey: ["music-top"], queryFn: () => topSongs(), enabled: seen, staleTime: 30 * 60_000, retry: 1 });
  const [picked, setPicked] = useState<Song | null>(null);
  const [state, setState] = useState({ playing: false, loading: false, pos: 0 });
  useEffect(() => {
    const on = (e: Event) => setPicked((e as CustomEvent<Song>).detail ?? null);
    const st = (e: Event) => setState((e as CustomEvent<{ playing: boolean; loading: boolean; pos: number }>).detail);
    window.addEventListener("bounty:widget-song", on);
    window.addEventListener("bounty:widget-state", st);
    return () => { window.removeEventListener("bounty:widget-song", on); window.removeEventListener("bounty:widget-state", st); };
  }, []);
  const song = picked ?? chart.data?.[0] ?? null;
  const words = useQuery({
    queryKey: ["widget-lyrics", song?.artist, song?.title],
    queryFn: () => widgetLyrics({ data: { title: song!.title, artist: song!.artist, seconds: Math.round((song!.ms || 0) / 1000) } }),
    enabled: seen && Boolean(song), staleTime: Infinity, retry: 1,
  });
  const lines = words.data ?? [];
  const [at, setAt] = useState(0);
  useEffect(() => { setAt(0); }, [song?.key]);
  useEffect(() => {
    if (!seen || lines.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const here = lines[at % lines.length]!;
    const next = lines[(at + 1) % lines.length]!;
    const gap = next.t > here.t ? next.t - here.t : 4;
    const id = window.setTimeout(() => setAt((n) => (n + 1) % lines.length), Math.min(6, Math.max(1.6, gap)) * 1000);
    return () => window.clearTimeout(id);
  }, [seen, lines, at]);
  const send = (what: string) => window.dispatchEvent(new CustomEvent("bounty:widget-control", { detail: what }));
  return (
    <div ref={box} className="wb wb-ly">
      {song?.cover ? <img className="wb-ly-bg" src={song.cover} alt="" loading="lazy" aria-hidden /> : null}
      <div className="wb-ly-top">
        <span className="wb-ly-cover">{song?.cover ? <img src={song.cover} alt="" loading="lazy" /> : <Music />}</span>
        <div className="wb-ly-meta">
          <p className="wb-ly-title">{song?.title ?? (chart.isError ? "The chart didn't load" : "Loading…")}</p>
          <p className="wb-ly-artist">{song?.artist ?? "\u00a0"}</p>
          <div className="wb-ly-ctl">
            <button type="button" onClick={() => send("prev")} aria-label="Previous song"><SkipBack /></button>
            <button type="button" className="wb-ly-play" onClick={() => send("toggle")} aria-label={state.playing ? "Pause the preview" : "Play a preview"}>
              {state.loading ? <Loader2 className="wb-spin" /> : state.playing ? <Pause /> : <Play />}
            </button>
            <button type="button" onClick={() => send("next")} aria-label="Next song"><SkipForward /></button>
            <span className="wb-ly-time">{time(state.pos * 30)}</span>
            <span className="wb-ly-bar"><i style={{ left: `${Math.round(state.pos * 100)}%` }} /></span>
            <span className="wb-ly-time">0:30</span>
          </div>
        </div>
      </div>
      <div className="wb-ly-words" aria-hidden>
        {lines.length ? [0, 1, 2].map((k) => (
          <p key={`${at}-${k}`} className="wb-ly-line" data-k={k}>{lines[(at + k) % lines.length]!.line}</p>
        )) : <p className="wb-ly-line" data-k={0}>{words.isLoading ? "…" : "♪"}</p>}
      </div>
    </div>
  );
}
