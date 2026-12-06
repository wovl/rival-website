import { createFileRoute, Link } from "@tanstack/react-router";
import { loadYouTube, type YTPlayer } from "@/lib/youtube";
import { useCallback, useEffect, useRef, useState } from "react";
import { Crown, Expand, Minimize, Pause, Play, RotateCcw, RotateCw, Square, Users, Volume2, VolumeX } from "lucide-react";

/**
 * rival's cinema (the bot's `cinema start`; its room lives in the bot, modules/cinema/engine.js). The video plays
 * here in YouTube's own player and is kept to the room's clock: pos seconds at server time `at`, playing or not.
 * This page long-polls /api/public/cinema/<id> (src/routes/api/public/cinema.$.ts), so a pause by the host reaches
 * everyone at once, and every 400 ms puts its own player back in step if it drifted more than a moment, or if
 * someone paused it locally (only the host pauses for the room). `?host=<token>` (from the bot's Host link button)
 * shows the host's controls; the bot checks the token on every control.
 */
export const Route = createFileRoute("/cinema/$id")({
  validateSearch: (search: Record<string, unknown>) => ({ host: typeof search["host"] === "string" ? search["host"].slice(0, 64) : "" }),
  head: () => ({
    meta: [
      { title: "Cinema — rival" },
      { name: "description", content: "Watch together, in sync, with rival's cinema." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "rival cinema" },
      { property: "og:description", content: "Watch together, in sync." },
    ],
  }),
  component: CinemaPage,
});

type Video = { id: string; title: string; channel: string; thumb: string; duration: number; live: boolean; unknownLength?: boolean };
type Room = {
  id: string; v: number; now: number; video: Video; playing: boolean; pos: number; at: number;
  finished: boolean; ended: boolean; seats: number; host: { name: string }; guild: string | null; isHost: boolean; startedAt: number;
};

const WAIT = 15;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}
/** Where the room is now, by the server's clock. Negative while it is counting down to its start. */
function roomTime(room: Room, offset: number) {
  const serverNow = Date.now() + offset;
  const raw = room.playing ? room.pos + (serverNow - room.at) / 1000 : room.pos;
  return room.video.duration ? Math.min(raw, room.video.duration) : raw;
}

/* ------------------------------------------------------------------ the room, kept up to date */
function useRoom(id: string, host: string) {
  const [room, setRoom] = useState<Room | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "gone" | "offline">("loading");
  const offset = useRef(0);
  const rtt = useRef(300);
  const version = useRef(0);
  const take = useCallback((data: Room, t0: number, t1: number, held: boolean) => {
    if (!held) rtt.current = Math.min(rtt.current * 0.5 + (t1 - t0) * 0.5, 3000);
    // A reply that was held open was written when it was sent, about half a round trip before it arrived.
    offset.current = data.now - (held ? t1 - rtt.current / 2 : (t0 + t1) / 2);
    if (data.v >= version.current) {
      version.current = data.v;
      setRoom(data);
    }
    setState("ok");
  }, []);

  useEffect(() => {
    let stop = false;
    const abort = new AbortController();
    void (async () => {
      let failures = 0;
      while (!stop) {
        const qs = new URLSearchParams();
        const held = version.current > 0;
        if (held) { qs.set("v", String(version.current)); qs.set("wait", String(WAIT)); }
        if (host) qs.set("host", host);
        const t0 = Date.now();
        try {
          const res = await fetch(`/api/public/cinema/${id}?${qs}`, { cache: "no-store", signal: abort.signal });
          if (res.status === 404) { setState("gone"); return; }
          if (!res.ok) throw new Error(String(res.status));
          take((await res.json()) as Room, t0, Date.now(), held && Date.now() - t0 > 1500);
          failures = 0;
        } catch {
          if (stop) return;
          failures++;
          if (failures > 2) setState("offline");
          await sleep(Math.min(1000 * failures, 5000));
        }
      }
    })();
    return () => { stop = true; abort.abort(); };
  }, [id, host, take]);

  const send = useCallback(async (action: string, pos?: number) => {
    const t0 = Date.now();
    const res = await fetch(`/api/public/cinema/${id}/control`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ host, action, ...(pos === undefined ? {} : { pos }) }),
    }).catch(() => null);
    if (!res) return "rival can't be reached right now.";
    const data = await res.json().catch(() => null);
    if (!res.ok) return (data as { error?: string } | null)?.error ?? "That didn't work.";
    take(data as Room, t0, Date.now(), false);
    return null;
  }, [id, host, take]);

  return { room, state, offset, send };
}

/* ------------------------------------------------------------------ YouTube's player */
// The loader and its types live in src/lib/youtube.ts.

/* ------------------------------------------------------------------ the page */
function CinemaPage() {
  const { id } = Route.useParams();
  const { host } = Route.useSearch();
  const { room, state, offset, send } = useRoom(id, host);
  const [seated, setSeated] = useState(false);
  const [ready, setReady] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [volume, setVolume] = useState(80);
  const [muted, setMuted] = useState(false);
  const [big, setBig] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const holder = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const loaded = useRef<string | null>(null);
  const lastSeek = useRef(0);
  const roomRef = useRef<Room | null>(null);
  roomRef.current = room;

  // The clock on the page moves on four times a second.
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 250); return () => clearInterval(t); }, []);
  useEffect(() => {
    try { const v = Number(localStorage.getItem("bounty.cinema.volume")); if (v >= 0 && v <= 100 && localStorage.getItem("bounty.cinema.volume") !== null) setVolume(v); } catch { /* private mode */ }
  }, []);

  // Make the player once the room is known.
  const videoId = room?.video.id ?? null;
  useEffect(() => {
    if (!videoId || player.current || !holder.current) return;
    let gone = false;
    void loadYouTube().then((YT) => {
      if (gone || !holder.current) return;
      const el = document.createElement("div");
      holder.current.replaceChildren(el);
      const r = roomRef.current;
      player.current = new YT.Player(el, {
        width: "100%", height: "100%", videoId,
        playerVars: { controls: 0, disablekb: 1, rel: 0, playsinline: 1, iv_load_policy: 3, fs: 0, modestbranding: 1, origin: window.location.origin, start: r ? Math.max(0, Math.floor(roomTime(r, offset.current))) : 0 },
        events: { onReady: () => { loaded.current = videoId; setReady(true); } },
      });
    }).catch(() => undefined); // blocked or slow: the page already shows its "stuck" note after a while
    return () => { gone = true; };
  }, [videoId, offset]);
  useEffect(() => () => { player.current?.destroy(); player.current = null; }, []);

  // A new video from the host.
  useEffect(() => {
    const p = player.current;
    if (!p || !ready || !room || loaded.current === room.video.id) return;
    loaded.current = room.video.id;
    const at = Math.max(0, roomTime(room, offset.current));
    if (seated) p.loadVideoById({ videoId: room.video.id, startSeconds: at });
    else p.cueVideoById({ videoId: room.video.id, startSeconds: at });
    lastSeek.current = Date.now();
  }, [room, ready, seated, offset]);

  // Keep the player on the room's clock.
  const sync = useCallback((force = false) => {
    const p = player.current, r = roomRef.current;
    if (!p || !r || !seated) return;
    const now = Date.now();
    const ps = p.getPlayerState();
    if (r.ended || r.finished) { if (ps === 1 || ps === 3) p.pauseVideo(); return; }
    const target = roomTime(r, offset.current);
    const running = r.playing && target >= 0;
    const cur = p.getCurrentTime();
    if (running) {
      if (ps !== 1 && ps !== 3) p.playVideo();
      if (!r.video.live && Math.abs(cur - target) > 1.5 && (force || now - lastSeek.current > 2500)) {
        p.seekTo(target + (ps === 1 ? 0.1 : 0.4), true);
        lastSeek.current = now;
      }
    } else {
      if (ps === 1 || ps === 3) p.pauseVideo();
      const hold = Math.max(0, r.playing ? r.pos : target);
      if (!r.video.live && Math.abs(cur - hold) > 0.6 && (force || now - lastSeek.current > 1200)) {
        p.seekTo(hold, true);
        lastSeek.current = now;
      }
    }
  }, [seated, offset]);
  useEffect(() => { const t = setInterval(() => sync(), 400); return () => clearInterval(t); }, [sync]);
  useEffect(() => { sync(true); }, [room?.v, sync]);

  useEffect(() => {
    const p = player.current;
    if (!p || !ready) return;
    p.setVolume(volume);
    if (muted || !seated) p.mute(); else p.unMute();
  }, [volume, muted, seated, ready]);

  // A phone may refuse to start until it is tapped again: offer that.
  useEffect(() => {
    if (!seated || !ready || !room?.playing) { setStuck(false); return; }
    const t = setTimeout(() => {
      const ps = player.current?.getPlayerState();
      const r = roomRef.current;
      setStuck(Boolean(r?.playing && !r.finished && !r.ended && roomTime(r, offset.current) >= 0 && ps !== 1 && ps !== 3));
    }, 2500);
    return () => clearTimeout(t);
  }, [seated, ready, room?.v, room?.playing, offset]);

  const takeSeat = () => {
    setSeated(true);
    setStuck(false);
    const p = player.current, r = roomRef.current;
    if (!p || !r) return;
    p.setVolume(volume);
    p.unMute();
    const target = roomTime(r, offset.current);
    if (!r.video.live && target >= 0) p.seekTo(target, true);
    lastSeek.current = Date.now();
    if (r.playing && target >= 0 && !r.finished && !r.ended) p.playVideo();
  };

  const toggleBig = async () => {
    const el = stage.current;
    if (!el) return;
    if (document.fullscreenElement) { await document.exitFullscreen().catch(() => undefined); setBig(false); return; }
    if (big) { setBig(false); return; }
    if (el.requestFullscreen) {
      try { await el.requestFullscreen(); setBig(true); return; } catch { /* fall through to the page-sized view */ }
    }
    setBig(true);
  };
  useEffect(() => {
    const off = () => { if (!document.fullscreenElement) setBig(false); };
    document.addEventListener("fullscreenchange", off);
    return () => document.removeEventListener("fullscreenchange", off);
  }, []);

  const act = async (action: string, pos?: number) => {
    const err = await send(action, pos);
    setNote(err);
    if (err) setTimeout(() => setNote(null), 4000);
  };
  const changeVolume = (v: number) => {
    setVolume(v);
    setMuted(v === 0);
    try { localStorage.setItem("bounty.cinema.volume", String(v)); } catch { /* private mode */ }
  };

  if (state === "gone") {
    return (
      <main className="cn cn-empty">
        <div className="cn-empty-box">
          <Square aria-hidden />
          <h1>This cinema has closed</h1>
          <p>Or the link is wrong. Ask the host to start one with <code>/cinema start</code> in Discord.</p>
          <Link to="/" className="cn-btn">rival.cx</Link>
        </div>
      </main>
    );
  }

  const v = room?.video;
  const t = room ? roomTime(room, offset.current) : 0;
  const len = v?.duration ?? 0;
  const counting = Boolean(room?.playing && t < 0);
  const status = !room ? "Loading the cinema…"
    : room.ended ? "The cinema has closed"
    : room.finished ? "Finished"
    : counting ? `Starting in ${Math.ceil(-t)}s`
    : v?.live ? (room.playing ? "Live" : "Paused")
    : room.playing ? "Playing" : "Paused";
  const isHost = Boolean(room?.isHost);

  return (
    <main className="cn" data-big={big || undefined}>
      {v?.thumb && <div className="cn-glow" style={{ backgroundImage: `url(${v.thumb})` }} aria-hidden />}
      <header className="cn-top">
        <Link to="/" className="cn-brand">rival <span>cinema</span></Link>
        {room?.guild && <span className="cn-guild">{room.guild}</span>}
        <span className="cn-seats" title="People who took a seat in Discord"><Users aria-hidden />{room?.seats ?? 0}</span>
      </header>

      <section className="cn-stage" ref={stage}>
        <div className="cn-frame">
          <div ref={holder} className="cn-player" />
          {(!seated || !ready || room?.ended || room?.finished || counting || stuck) && (
            <div className="cn-cover" style={v?.thumb && (!seated || room?.ended) ? { backgroundImage: `url(${v.thumb})` } : undefined}>
              <div className="cn-cover-in">
                {room?.ended ? (
                  <><Square aria-hidden /><b>The cinema has closed</b><span>Thanks for watching.</span></>
                ) : !seated ? (
                  <>
                    <button type="button" className="cn-seat" onClick={takeSeat} disabled={!room}>
                      <Play aria-hidden /><span>Take your seat</span>
                    </button>
                    <span>{status}{room && !counting && !v?.live && len ? ` • ${clock(Math.max(0, t))} / ${clock(len)}` : ""}</span>
                  </>
                ) : room?.finished ? (
                  <><b>Finished</b><span>{isHost ? "Play it again, or change the video in Discord." : "The host can play it again."}</span></>
                ) : counting ? (
                  <><b>Starting in {Math.ceil(-t)}</b><span>Everyone starts together.</span></>
                ) : stuck ? (
                  <button type="button" className="cn-seat" onClick={takeSeat}><Play aria-hidden /><span>Tap to start</span></button>
                ) : (
                  <span>Loading the player…</span>
                )}
              </div>
            </div>
          )}
        </div>
        {big && <button type="button" className="cn-shrink" onClick={toggleBig} aria-label="Leave full screen"><Minimize aria-hidden /></button>}
      </section>

      <section className="cn-info">
        <div className="cn-title">
          <h1>{v?.title ?? "rival cinema"}</h1>
          {v && <p>{[v.channel, v.live ? "Live" : len ? clock(len) : null].filter(Boolean).join(" • ")}</p>}
        </div>

        <div className="cn-bar">
          <span className="cn-state" data-on={room?.playing && !counting && !room.finished && !room.ended ? "" : undefined}>
            {room?.playing && !counting && !room.finished && !room.ended ? <i /> : null}{status}
          </span>
          {!v?.live && len > 0 && (
            <>
              <span className="cn-time">{clock(Math.max(0, t))}</span>
              {isHost ? (
                <input className="cn-track" type="range" min={0} max={len} step={1} value={Math.max(0, Math.min(len, Math.floor(t)))}
                  aria-label="Move through the video" onChange={(e) => void act("seek", Number(e.target.value))}
                  style={{ ["--fill" as string]: `${Math.max(0, Math.min(1, t / len)) * 100}%` }} />
              ) : (
                <span className="cn-track cn-track-ro" style={{ ["--fill" as string]: `${Math.max(0, Math.min(1, t / len)) * 100}%` }} aria-hidden />
              )}
              <span className="cn-time">{clock(len)}</span>
            </>
          )}
        </div>

        <div className="cn-controls">
          {isHost && !room?.ended && (
            <div className="cn-host">
              <span className="cn-host-tag"><Crown aria-hidden />Host</span>
              {!v?.live && <button type="button" className="cn-ctl" onClick={() => void act("back")} aria-label="Back 10 seconds"><RotateCcw aria-hidden /><small>10</small></button>}
              <button type="button" className="cn-ctl cn-ctl-main" onClick={() => void act(room?.finished ? "restart" : "toggle")} aria-label={room?.playing ? "Pause for everyone" : "Play for everyone"}>
                {room?.playing && !room.finished ? <Pause aria-hidden /> : <Play aria-hidden />}
              </button>
              {!v?.live && <button type="button" className="cn-ctl" onClick={() => void act("forward")} aria-label="Forward 30 seconds"><RotateCw aria-hidden /><small>30</small></button>}
              <button type="button" className="cn-ctl cn-ctl-end" onClick={() => { if (window.confirm("End the cinema for everyone?")) void act("end"); }}>End</button>
            </div>
          )}
          <div className="cn-me">
            <button type="button" className="cn-ctl" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute" : "Mute"}>
              {muted || volume === 0 ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
            </button>
            <input className="cn-vol" type="range" min={0} max={100} value={muted ? 0 : volume} onChange={(e) => changeVolume(Number(e.target.value))} aria-label="Volume"
              style={{ ["--fill" as string]: `${muted ? 0 : volume}%` }} />
            <button type="button" className="cn-ctl" onClick={() => void toggleBig()} aria-label={big ? "Leave full screen" : "Full screen"}>
              {big ? <Minimize aria-hidden /> : <Expand aria-hidden />}
            </button>
          </div>
        </div>

        {note && <p className="cn-note" role="status">{note}</p>}
        {state === "offline" && <p className="cn-note" role="status">Reconnecting to the cinema…</p>}

        <p className="cn-foot">
          {room && <>Hosted by <b>{room.host.name}</b>. </>}
          {isHost ? "You control the cinema for everyone. Keep this link to yourself." : "Only the host can pause or skip; your player follows the room."}
          {v && <> <a href={`https://youtu.be/${v.id}`} target="_blank" rel="noopener noreferrer">Open on YouTube</a></>}
        </p>
      </section>
    </main>
  );
}
