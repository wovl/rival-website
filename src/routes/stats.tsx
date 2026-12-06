import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Clock, Gauge, Headphones, MessageSquare, Music2, Server, Terminal, Users, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { LIVE_EVERY, liveQuery } from "@/lib/live.functions";
import { numbersQuery } from "@/lib/queries";
import { LiveNumber, LiveUptime } from "@/components/live-number";
import { NumbersBoard } from "@/components/numbers";
import { StatusTabs } from "@/components/status-tabs";
import { Reveal } from "@/components/reveal";

// rival's stats, live (hesis, 02:22 on 2026-11-23: "make a tab for stats, where you see all rival's
// stats; I want it to update live on the website, I wanna see the numbers go up, no refreshing"). The top
// is read from the bot every three seconds (liveQuery, the bot's /api/public/stats/live) and each number
// glides from one reading to the next, so commands run and messages counted keep climbing while people
// use rival. Under it, the all-time board by area (numbersQuery, worked out by the bot every five
// minutes), which used to sit on the status page. Every number is the bot's own: nothing is estimated.

export const Route = createFileRoute("/stats")({
  head: () => ({
    meta: [
      { title: "Live stats — rival" },
      { name: "description", content: "rival's numbers as they happen: commands run, messages counted, servers, members and more, updating live." },
      { property: "og:title", content: "Live stats — rival" },
      { property: "og:description", content: "rival's numbers as they happen." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Stats,
});

function Stats() {
  const { data: live, isFetched } = useQuery(liveQuery);
  const { data: numbers } = useQuery({ ...numbersQuery, refetchInterval: 60_000 });
  const down = isFetched && !live;
  return (
    <main className="g-wrap ss pb-20">
      <StatusTabs title="Live stats" />
      <header className="ss-top ss-top-tight">
        <p>rival's numbers as they happen. Nothing to refresh: they move as commands run and messages come in.</p>
        <div className="ss-state" data-state={live ? "ok" : down ? "bad" : "wait"} aria-live="polite">
          <i className="ss-live-dot" aria-hidden />
          <b>{live ? "Live" : down ? "rival isn't answering right now" : "Connecting"}</b>
          <small>{live ? `updated every ${LIVE_EVERY / 1000} seconds` : down ? "the numbers come back as soon as it does" : " "}</small>
        </div>
      </header>

      <div className="ss-big">
        {/* On arrival both count up to the real total (hesis, 01:57 on 2026-11-26): messages from 15,000 below, commands
            from the same share of their own total, so each climbs at its own pace and lands on the bot's reading. */}
        <Big icon={Terminal} label="Commands run" value={live?.commands} rise={live?.messages && live.commands ? Math.round((RISE * live.commands) / live.messages) : 0} note="every command run, typed or slash, all time" />
        <Big icon={MessageSquare} label="Messages counted" value={live?.messages} rise={RISE} note="in the servers rival is in, since it started counting"
          pace={live?.messagesPerMinute} />
      </div>

      <div className="ss-tiles ss-tiles-6">
        <Tile icon={Server} label="Servers"><LiveNumber value={live?.servers} over={LIVE_EVERY} rise={live?.servers ?? 0} riseMs={TILE_RISE_MS} /></Tile>
        <Tile icon={Users} label="Members"><LiveNumber value={live?.members} over={LIVE_EVERY} rise={live?.members ?? 0} riseMs={TILE_RISE_MS} /></Tile>
        <Tile icon={Headphones} label="In voice now"><LiveNumber value={live?.inVoice} over={LIVE_EVERY} rise={live?.inVoice ?? 0} riseMs={TILE_RISE_MS} /></Tile>
        <Tile icon={Music2} label="Playing music"><LiveNumber value={live?.music} over={LIVE_EVERY} rise={live?.music ?? 0} riseMs={TILE_RISE_MS} /><small> servers</small></Tile>
        <Tile icon={Gauge} label="Ping">{live && live.ping > 0 ? <><LiveNumber value={live.ping} over={LIVE_EVERY} /><small>ms</small></> : "—"}</Tile>
        <Tile icon={Clock} label="Up for"><LiveUptime seconds={live?.uptime} at={live?.at} /></Tile>
      </div>

      {numbers && numbers.areas.length > 0 && (
        <Reveal className="nx-fade">
          <h2 className="ss-h">All-time, by area</h2>
          <NumbersBoard data={numbers} />
        </Reveal>
      )}
    </main>
  );
}

/** How far below the real total the messages counter starts when the page opens, and how long the big counters take to catch up. */
const RISE = 15_000;
const BIG_RISE_MS = 7_000;
const TILE_RISE_MS = 2_600;

/**
 * `pace`: the real pace, how many came in during the last minute, worked out by the bot from its own exact total
 * (its modules/stats/live.js, hesis 2026-11-27: "do the real pace thing"). Hidden until the bot has a minute of samples.
 */
function Big({ icon: Icon, label, value, note, rise, pace }: { icon: LucideIcon; label: string; value: number | null | undefined; note: string; rise: number; pace?: number | null | undefined }) {
  return (
    <div className="ss-big-card">
      <div className="ss-tile-label"><Icon aria-hidden /> {label}</div>
      <LiveNumber value={value} over={LIVE_EVERY} rise={rise} riseMs={BIG_RISE_MS} className="ss-big-value" />
      {pace != null && (
        <div className="ss-pace" aria-live="off">
          <i className="ss-live-dot" aria-hidden />
          <b><LiveNumber value={pace} over={LIVE_EVERY} /></b> in the last minute
        </div>
      )}
      <div className="ss-big-note">{note}</div>
    </div>
  );
}

function Tile({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="ss-tile">
      <div className="ss-tile-label"><Icon aria-hidden /> {label}</div>
      <div className="ss-tile-value">{children}</div>
    </div>
  );
}
