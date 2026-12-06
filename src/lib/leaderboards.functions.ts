// Every bounty-wide leaderboard for /leaderboards (hesis, 2026-11-28: "On the website add a leaderboard page for all
// leaderboards in games and fun stuff. With the games stats bellow like games played ect. And most wins ect.").
// The bot answers at /api/public/leaderboards (its modules/stats/leaderboards.js): the joke meters' best rolls, Elo
// for chess, checkers and Connect Four, and the arcade's numbers. This reads it on the site's server, checks its
// shape and keeps it a minute. People appear by display name and avatar only; `/games privacy` in Discord takes
// anyone off every board.
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

const n = z.number().finite();
const person = { name: z.string(), avatar: z.string().nullable() };
const meter = z.object({ top: z.array(z.object({ ...person, value: n })), people: n, rolls: n });
const elo = z.object({
  top: z.array(z.object({ ...person, rating: n, peak: n, games: n, wins: n, losses: n, draws: n })),
  rated: n,
});
const player = z.object({ ...person, wins: n, losses: n, draws: n, games: n, rate: n });
const boards = z.object({
  at: n,
  meters: z.record(z.string(), meter),
  elo: z.record(z.string(), elo),
  games: z
    .object({
      played: n,
      wins: n,
      players: n,
      perGame: z.record(z.string(), z.object({ played: n, players: n })),
      mostWins: z.array(player),
      mostGames: z.array(player),
      bestRate: z.array(player),
    })
    .nullable(),
});
export type Boards = z.infer<typeof boards>;

let cache: { at: number; data: Boards | null } | null = null;

export const getBoards = createServerFn({ method: "GET" }).handler(async (): Promise<Boards | null> => {
  if (cache && Date.now() - cache.at < 60_000) return cache.data;
  let data: Boards | null = null;
  try {
    const { botBase } = await import("./bot-base.server");
    const base = await botBase();
    if (base) {
      const res = await fetch(`${base.replace(/\/+$/, "")}/api/public/leaderboards`, { signal: AbortSignal.timeout(8_000) });
      const parsed = res.ok ? boards.safeParse(await res.json()) : null;
      if (parsed?.success) data = parsed.data;
    }
  } catch {
    /* null: the page says the bot isn't answering */
  }
  // A failed read is kept only briefly, so the page fills in as soon as the bot answers again.
  cache = { at: data ? Date.now() : Date.now() - 50_000, data };
  return data;
});

export const boardsQuery = queryOptions({
  queryKey: ["leaderboards"],
  queryFn: () => getBoards(),
  refetchInterval: 60_000,
  refetchIntervalInBackground: false,
  staleTime: 30_000,
});
