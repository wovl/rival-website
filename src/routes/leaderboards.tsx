import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Brain, Crown, Gamepad2, Heart, Medal, Percent, Ruler, Sparkles, Swords, Trophy, Users, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { boardsQuery, type Boards } from "@/lib/leaderboards.functions";
import { fmt } from "@/lib/site";

// Every bounty-wide leaderboard on one page (hesis, 2026-11-28: "On the website add a leaderboard page for all
// leaderboards in games and fun stuff. With the games stats bellow like games played ect. And most wins ect.").
// Read from the bot's /api/public/leaderboards through getBoards (src/lib/leaderboards.functions.ts), a minute old
// at most. The Elo table is laid out like the bot's own leaderboard pictures (which follow chess.com's: gold, silver
// and bronze tiles for the top three, "#4" after, a square picture, a red title tag, the rating on the right); the
// rest is the site's greed look (lbp-* styles at the end of styles.css). Everything is real: names and pictures are
// the people's own Discord display names and avatars, numbers are the bot's. Nothing is shown when the bot doesn't
// answer, and nobody is made up to fill an empty board.

export const Route = createFileRoute("/leaderboards")({
  head: () => ({
    meta: [
      { title: "Leaderboards — rival" },
      { name: "description", content: "rival's leaderboards across every server: chess, checkers and Connect Four Elo, the fun commands' best rolls, and arcade stats." },
      { property: "og:title", content: "Leaderboards — rival" },
      { property: "og:description", content: "Elo ratings, the fun commands' records and arcade stats from every server rival is in." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Leaderboards,
});

const GAMES = [
  ["chess", "Chess"],
  ["checkers", "Checkers"],
  ["connect4", "Connect Four"],
] as const;
const ARCADE: Record<string, string> = { chess: "Chess", checkers: "Checkers", connect4: "Connect Four", words: "Word Tiles", holdem: "Texas Hold'em", eights: "Crazy Eights", hearts: "Hearts" };
const METERS: { key: string; name: string; icon: LucideIcon; unit: string; command: string }[] = [
  { key: "bitches", name: "Bitches", icon: Heart, unit: "", command: ",bitches" },
  { key: "aura", name: "Aura", icon: Sparkles, unit: "aura", command: ",aura" },
  { key: "iq", name: "IQ", icon: Brain, unit: "IQ", command: ",iq" },
  { key: "dih", name: "Dih", icon: Ruler, unit: "in", command: ",dih" },
];
/** rival's own rating bands, the tags the bot shows beside names (its modules/arcade/elo.js titleFor). */
const titleFor = (r: number) => (r >= 2500 ? "GM" : r >= 2400 ? "IM" : r >= 2300 ? "FM" : r >= 2200 ? "CM" : r >= 2000 ? "NM" : null);

function Avatar({ src, name, size = 44 }: { src: string | null; name: string; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return <span className="lbp-av lbp-av-blank" style={{ width: size, height: size }} aria-hidden>{(name.trim()[0] ?? "?").toUpperCase()}</span>;
  }
  return <img className="lbp-av" src={src} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
}

function Rank({ n }: { n: number }) {
  if (n > 3) return <span className="lbp-rank lbp-rank-n">#{n}</span>;
  return <span className="lbp-rank lbp-rank-tile" data-place={n}>{n}</span>;
}

function SectionHead({ icon: Icon, title, line, children }: { icon: LucideIcon; title: string; line: ReactNode; children?: ReactNode }) {
  return (
    <div className="lbp-head">
      <div>
        <h2><span className="lbp-head-ico" aria-hidden><Icon /></span>{title}</h2>
        <p>{line}</p>
      </div>
      {children}
    </div>
  );
}

function EloBoard({ data }: { data: Boards }) {
  const [game, setGame] = useState<(typeof GAMES)[number][0]>("chess");
  const board = data.elo[game];
  return (
    <section className="lbp-sec">
      <SectionHead icon={Swords} title="Elo ratings" line="Every rated game counts, in every server, games against rival included. Everyone starts at 1200.">
        <div className="lbp-tabs" role="tablist" aria-label="Game">
          {GAMES.map(([key, name]) => (
            <button key={key} type="button" role="tab" aria-selected={game === key} data-on={game === key || undefined} onClick={() => setGame(key)}>
              {name}
              <small>{fmt(data.elo[key]?.rated ?? 0)}</small>
            </button>
          ))}
        </div>
      </SectionHead>
      <div className="lbp-table">
        <div className="lbp-thead"><span>Player</span><span>Rating</span></div>
        {board?.top.length ? (
          board.top.map((p, i) => {
            const tag = titleFor(p.rating);
            return (
              <div className="lbp-row" key={`${p.name}-${i}`}>
                <Rank n={i + 1} />
                <Avatar src={p.avatar} name={p.name} />
                <div className="lbp-who">
                  <b>{tag && <i className="lbp-tag">{tag}</i>}<span>{p.name}</span></b>
                  <small>{fmt(p.games)} game{p.games === 1 ? "" : "s"} · {fmt(p.wins)} won · {fmt(p.losses)} lost{p.draws ? ` · ${fmt(p.draws)} drawn` : ""}</small>
                </div>
                <span className="lbp-val">{p.rating}</span>
              </div>
            );
          })
        ) : (
          <p className="lbp-empty">Nobody has a {GAMES.find(([k]) => k === game)?.[1]} rating yet. Play one with <code>,{game === "connect4" ? "c4" : game}</code> in Discord.</p>
        )}
      </div>
    </section>
  );
}

function MeterCard({ meter, data }: { meter: (typeof METERS)[number]; data: Boards }) {
  const board = data.meters[meter.key];
  const Icon = meter.icon;
  return (
    <article className="lbp-card">
      <header>
        <span className="lbp-card-ico" aria-hidden><Icon /></span>
        <div>
          <h3>{meter.name}</h3>
          <small>{board ? `${fmt(board.people)} ${board.people === 1 ? "person" : "people"} · ${fmt(board.rolls)} rolls` : "No answer"}</small>
        </div>
        <code>{meter.command}</code>
      </header>
      {board?.top.length ? (
        <ol className="lbp-list">
          {board.top.map((p, i) => (
            <li key={`${p.name}-${i}`}>
              <Rank n={i + 1} />
              <Avatar src={p.avatar} name={p.name} size={34} />
              <span className="lbp-name">{p.name}</span>
              <span className="lbp-num">{fmt(p.value)}{meter.unit ? <small> {meter.unit}</small> : null}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="lbp-empty">Nobody yet. Roll with <code>{meter.command}</code>.</p>
      )}
    </article>
  );
}

type Player = NonNullable<Boards["games"]>["mostWins"][number];

function PlayerList({ title, icon: Icon, rows, value }: { title: string; icon: LucideIcon; rows: Player[]; value: (p: Player) => ReactNode }) {
  return (
    <article className="lbp-card">
      <header>
        <span className="lbp-card-ico" aria-hidden><Icon /></span>
        <div><h3>{title}</h3></div>
      </header>
      {rows.length ? (
        <ol className="lbp-list">
          {rows.map((p, i) => (
            <li key={`${p.name}-${i}`}>
              <Rank n={i + 1} />
              <Avatar src={p.avatar} name={p.name} size={34} />
              <span className="lbp-name">{p.name}</span>
              <span className="lbp-num">{value(p)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="lbp-empty">Nobody yet.</p>
      )}
    </article>
  );
}

function GameStats({ data }: { data: Boards }) {
  const g = data.games;
  if (!g) return null;
  const most = Math.max(1, ...Object.values(g.perGame).map((x) => x.played));
  const tiles: [LucideIcon, string, number][] = [
    [Gamepad2, "Games played", g.played],
    [Users, "Players", g.players],
    [Trophy, "Wins", g.wins],
  ];
  return (
    <section className="lbp-sec">
      <SectionHead icon={Gamepad2} title="Games" line="Every arcade game finished in every server: chess, checkers, Connect Four, Word Tiles, Hold'em, Crazy Eights and Hearts. A game between two people counts for each of them." />
      <div className="lbp-tiles">
        {tiles.map(([Icon, label, n]) => (
          <div className="lbp-tile" key={label}>
            <small><Icon aria-hidden /> {label}</small>
            <b>{fmt(n)}</b>
          </div>
        ))}
      </div>
      <div className="lbp-card lbp-bars">
        <h3>Games played by game</h3>
        {Object.entries(ARCADE).map(([key, name]) => {
          const row = g.perGame[key] ?? { played: 0, players: 0 };
          return (
            <div className="lbp-bar" key={key}>
              <span>{name}</span>
              <i aria-hidden><em style={{ width: `${Math.max(row.played ? 2 : 0, (row.played / most) * 100)}%` }} /></i>
              <b>{fmt(row.played)}</b>
            </div>
          );
        })}
      </div>
      <div className="lbp-grid">
        <PlayerList title="Most wins" icon={Crown} rows={g.mostWins} value={(p) => <>{fmt(p.wins)}<small> wins</small></>} />
        <PlayerList title="Most games" icon={Medal} rows={g.mostGames} value={(p) => <>{fmt(p.games)}<small> games</small></>} />
        <PlayerList title="Best win rate" icon={Percent} rows={g.bestRate} value={(p) => <>{p.rate}%<small> of {fmt(p.games)}</small></>} />
      </div>
      <p className="lbp-fine">Best win rate counts people with 10 or more games.</p>
    </section>
  );
}

function Leaderboards() {
  const { data, isFetched } = useQuery(boardsQuery);
  return (
    <main className="g-wrap lbp pb-20">
      <header className="lbp-top">
        <span className="lbp-top-ico" aria-hidden><Trophy /></span>
        <h1>Leaderboards</h1>
        <p>The best across every server rival is in: Elo for chess, checkers and Connect Four, the fun commands' records, and the arcade's numbers. Updated every minute.</p>
      </header>
      {!data ? (
        <p className="lbp-state">{isFetched ? "rival isn't answering right now. The boards come back as soon as it does." : "Loading the leaderboards…"}</p>
      ) : (
        <>
          <EloBoard data={data} />
          <section className="lbp-sec">
            <SectionHead icon={Sparkles} title="Fun commands" line="Each person's best single roll. The bigger the number, the rarer it is." />
            <div className="lbp-grid lbp-grid-2">
              {METERS.map((m) => <MeterCard key={m.key} meter={m} data={data} />)}
            </div>
          </section>
          <GameStats data={data} />
        </>
      )}
      <p className="lbp-fine lbp-privacy">People are shown by their Discord display name and picture. Don't want to be on the boards? Run <code>/games privacy</code> in Discord and you're taken off all of them, here and in the bot.</p>
    </main>
  );
}
