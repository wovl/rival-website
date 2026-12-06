// The site's music player, in the bottom right corner of every page but the dashboard and the docs. It shares
// one pill (the dock) with the feedback button, which opens the feedback card (rate-bounty.tsx).
//
// Since 21:11 on 2026-11-23 it is entirely the site's own (hesis: "make the Spotify thing fully custom, so you
// search up the song and it shows the songs from Spotify; custom, not direct, because it doesn't work"). No
// embedded Spotify player: our panel and our own <audio>.
//
//   idle      a round button with a flat disc icon. Nothing is fetched until it is pressed.
//   open      the panel: a search (Spotify's catalogue through the bot, or Deezer's when the bot can't search
//             Spotify; src/lib/music.functions.ts), what is playing with its bar and controls, and a list: the
//             search's songs, or the rap chart it starts on.
//   playing   the pill shows the cover turning as a disc and the title going past.
//
// Songs play as 30-second previews: Spotify gives apps no audio, so the preview is the same recording on Deezer
// (found by its ISRC), or Apple's. Whole songs would need each listener's own Spotify Premium login. When a
// preview ends the next song in the list starts. Nothing here draws Spotify's logo; a Spotify song links to
// its page there in words. On a phone the panel is a sheet along the bottom. Styles: "mu-" in styles.css.
import { useQuery } from "@tanstack/react-query";
import { Disc3, ExternalLink, MessageSquareText, Pause, Play, Search, SkipBack, SkipForward, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { feedback, useFeedbackOpen } from "@/components/rate-bounty";
import { searchSongs, songPreview, topSongs, type Song } from "@/lib/music.functions";

const clock = (ms: number) => (ms > 0 ? `${Math.floor(ms / 60_000)}:${String(Math.floor((ms % 60_000) / 1000)).padStart(2, "0")}` : "");
// A tiny silent sound, played inside the tap itself: phones only let a page start audio from a tap, and the real
// preview arrives a moment later, after the tap is over. Once this element has played once, it may play again.
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

/** A song's cover, or a flat disc icon when there is no song (or no cover). */
function Cover({ cover, className }: { cover: string | null | undefined; className: string }) {
  return <span className={className}>{cover ? <img src={cover} alt="" loading="lazy" /> : <Disc3 aria-hidden />}{cover && <i aria-hidden />}</span>;
}

export function SiteMusic({ quiet }: { quiet: boolean }) {
  // Pressed at least once: from then on the pill shows on every page.
  const [touched, setTouched] = useState(false);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [now, setNow] = useState<Song | null>(null);
  /** The list the song was picked from: what plays next. */
  const [queue, setQueue] = useState<Song[]>([]);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pos, setPos] = useState({ at: 0, of: 30 });
  const box = useRef<HTMLDivElement>(null);
  const sound = useRef<HTMLAudioElement | null>(null);
  /** Which play was asked for last, so a slow answer for an earlier song is ignored. */
  const ask = useRef(0);

  const chart = useQuery({ queryKey: ["music-top"], queryFn: () => topSongs(), enabled: touched, staleTime: 30 * 60_000, retry: 1 });
  const found = useQuery({ queryKey: ["music-search", q], queryFn: () => searchSongs({ data: { q } }), enabled: q.length >= 2, staleTime: 10 * 60_000, retry: false });
  useEffect(() => {
    const timer = setTimeout(() => setQ(typed.trim()), 350);
    return () => clearTimeout(timer);
  }, [typed]);

  const audio = () => {
    if (!sound.current) {
      const a = new Audio();
      a.preload = "auto";
      const real = () => Boolean(a.src) && !a.src.startsWith("data:");
      a.addEventListener("play", () => { if (real()) setPlaying(true); });
      a.addEventListener("playing", () => { if (real()) setPlaying(true); });
      a.addEventListener("pause", () => setPlaying(false));
      a.addEventListener("timeupdate", () => { if (real()) setPos({ at: a.currentTime, of: Number.isFinite(a.duration) && a.duration > 0 ? a.duration : 30 }); });
      sound.current = a;
    }
    return sound.current;
  };

  const play = useCallback((song: Song, list: Song[]) => {
    const a = audio();
    const mine = ++ask.current;
    // The homepage's player widget goes quiet when this one starts (home-widgets.tsx).
    window.dispatchEvent(new Event("bounty:music"));
    setNow(song);
    setQueue(list);
    setProblem(null);
    setLoading(true);
    setPos({ at: 0, of: 30 });
    // Inside the tap: unlock the element for phones before the preview's address comes back.
    a.src = SILENT;
    void a.play().catch(() => undefined);
    void songPreview({ data: { key: song.key, isrc: song.isrc, title: song.title, artist: song.artist } })
      .then((url) => {
        if (mine !== ask.current) return;
        setLoading(false);
        if (!url) { setProblem("No preview for this song. Try another."); a.pause(); return; }
        a.src = url;
        void a.play().catch(() => setProblem("Press play to start."));
      })
      .catch(() => { if (mine === ask.current) { setLoading(false); setProblem("That didn't load. Try again."); } });
  }, []);

  const step = useCallback((by: 1 | -1) => {
    if (!now || !queue.length) return;
    const i = queue.findIndex((s) => s.key === now.key);
    const next = queue[(i + by + queue.length) % queue.length];
    if (next) play(next, queue);
  }, [now, queue, play]);
  // When a preview ends, the next song in the list.
  useEffect(() => {
    const a = sound.current;
    if (!a) return;
    // Only a real preview finishing moves on. The silent sound played inside the tap (SILENT) ends at once, and
    // reacting to that skipped from song to song as fast as each one loaded (hesis, 21:20 on 2026-11-23).
    const ended = () => {
      if (!a.src || a.src.startsWith("data:") || !(a.duration > 2) || a.currentTime < a.duration - 1) return;
      step(1);
    };
    a.addEventListener("ended", ended);
    return () => a.removeEventListener("ended", ended);
  }, [step, now]);
  const toggle = () => {
    const a = sound.current;
    if (!a || !now) { const first = rows[0]; if (first) play(first, rows); return; }
    if (a.paused) void a.play().catch(() => undefined);
    else a.pause();
  };

  // Closed by a press anywhere else, or Escape.
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", escape); };
  }, [open]);
  // The homepage demo's voice (hero-demo.tsx) asks for quiet when it starts, so the two never talk over each other.
  useEffect(() => {
    const hush = () => sound.current?.pause();
    window.addEventListener("bounty:hush", hush);
    return () => window.removeEventListener("bounty:hush", hush);
  }, []);
  useEffect(() => () => { sound.current?.pause(); }, []);
  // The feedback card opens in the same corner: only one of the two is up at a time.
  const feedbackOpen = useFeedbackOpen();
  useEffect(() => { if (feedbackOpen) setOpen(false); }, [feedbackOpen]);
  // The dock sits in the top right corner, where the top bar's Dashboard and menu buttons are, so it stays
  // hidden while they are on screen and fades in once they've scrolled away (hesis, 01:16 on 2026-11-26).
  // Pages without the bar (the dashboard, docs) show it straight away.
  const [past, setPast] = useState(false);
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const bar = document.querySelector(".ct-bar");
      setPast(!bar || bar.getBoundingClientRect().bottom < 6);
    };
    const ask = () => { if (!frame) frame = requestAnimationFrame(check); };
    check();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    return () => { window.removeEventListener("scroll", ask); window.removeEventListener("resize", ask); cancelAnimationFrame(frame); };
  }, []);

  const searching = q.length >= 2;
  const rows = searching ? found.data ?? [] : chart.data ?? [];
  if (quiet && !touched) return null;
  const busy = searching ? found.isFetching && !found.data : chart.isFetching && !chart.data;
  const fromSpotify = rows.some((r) => r.from === "spotify");
  const live = now;
  return (
    <div ref={box} className="mu mu-own" data-open={open || undefined} data-playing={playing || undefined} data-live={live ? "" : undefined} data-away={(!past && !open && !feedbackOpen) || undefined}>
      {open && <button type="button" className="mu-scrim" aria-label="Close the music player" tabIndex={-1} onClick={() => setOpen(false)} />}
      {touched && (
        <div className="mu-panel" role="dialog" aria-label="Music" aria-hidden={!open || undefined} inert={!open}>
          <span className="mu-grab" aria-hidden />
          <label className="mu-find">
            <Search aria-hidden />
            <input value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="What do you want to play?" aria-label="Search for a song" maxLength={60} enterKeyHint="search" />
            {typed && <button type="button" aria-label="Clear the search" onClick={() => setTyped("")}><X /></button>}
          </label>
          {now && (
            <div className="mu-np">
              <Cover cover={now.cover} className="mu-np-art" />
              <div className="mu-np-text">
                <span className="mu-np-title">{now.title}</span>
                <span className="mu-np-artist">{now.artist}</span>
                {now.link && <a className="mu-np-link" href={now.link} target="_blank" rel="noreferrer">{now.from === "spotify" ? "Open in Spotify" : "Open in Deezer"}<ExternalLink aria-hidden /></a>}
              </div>
              <div className="mu-np-ctl">
                <button type="button" aria-label="Previous song" onClick={() => step(-1)}><SkipBack /></button>
                <button type="button" className="mu-np-play" aria-label={playing ? "Pause" : "Play"} onClick={toggle} data-loading={loading || undefined}>{playing && !loading ? <Pause /> : <Play />}</button>
                <button type="button" aria-label="Next song" onClick={() => step(1)}><SkipForward /></button>
              </div>
              <div className="mu-np-bar" aria-hidden><i style={{ width: `${Math.min(100, (pos.at / pos.of) * 100)}%` }} /></div>
              <div className="mu-np-times" aria-hidden><span>{clock(pos.at * 1000) || "0:00"}</span><span>{clock(pos.of * 1000)}</span></div>
              {problem && <p className="mu-np-problem" role="status">{problem}</p>}
            </div>
          )}
          <p className="mu-h">{searching ? "Songs" : "Top rap right now"}</p>
          <div className="mu-list no-scrollbar" key={searching ? q : "top"}>
            {busy ? Array.from({ length: 5 }, (_, i) => <span key={i} className="mu-skel" style={{ animationDelay: `${i * 90}ms` }} />)
              : searching && found.isError ? <p className="mu-empty">{(found.error as Error).message || "Search isn't answering right now."}</p>
              : rows.length === 0 ? <p className="mu-empty">{searching ? <>No song matches “{q}”.</> : "The chart didn't load. Search for a song instead."}</p>
              : rows.map((row, i) => (
                <button key={row.key} type="button" className="mu-row" data-on={row.key === now?.key || undefined} style={{ animationDelay: `${Math.min(i, 10) * 28}ms` }} onClick={() => play(row, rows)}>
                  <Cover cover={row.cover} className="mu-row-art" />
                  <span className="min-w-0 flex-1"><span className="mu-row-title">{row.title}</span><span className="mu-row-artist">{row.artist}</span></span>
                  {row.key === now?.key && playing ? <span className="mu-eq" aria-label="Playing"><i /><i /><i /></span> : <span className="mu-row-time">{clock(row.ms)}</span>}
                </button>
              ))}
          </div>
          <p className="mu-foot">30-second previews. {searching && fromSpotify ? "Songs from Spotify's catalogue; the previews come from Deezer or Apple." : searching ? "Songs and previews from Deezer." : "The chart and previews come from Deezer."}</p>
        </div>
      )}
      {/* The dock: one pill holding both buttons. Feedback on the left, music on the right. Without `quiet` only (the feedback card stays off pages with their own frame). */}
      <div className="mu-dock">
        {!quiet && <button type="button" className="mu-fb" aria-label="Feedback on rival" aria-pressed={feedbackOpen} title="Feedback" onClick={() => feedback.toggle()}><MessageSquareText /></button>}
        <button type="button" className="mu-pill" aria-expanded={open} aria-label={live ? `${live.title}, ${live.artist}. Open the music player` : "Open the music player"}
          onClick={() => { feedback.close(); setTouched(true); setOpen(!open); }}>
          <Cover cover={live?.cover} className="mu-disc" />
          {live && (
            <span className="mu-text">
              {/* the tunnel: three letters wide, the title passing through it */}
              <span className="mu-belt" aria-hidden style={{ "--n": live.title.length } as CSSProperties}><span key={live.key}>{live.title}</span></span>
              <span className="mu-full">{live.title}</span>
              <span className="mu-artist">{live.artist}</span>
            </span>
          )}
          {live && <span className="mu-eq" aria-hidden><i /><i /><i /></span>}
        </button>
      </div>
    </div>
  );
}
