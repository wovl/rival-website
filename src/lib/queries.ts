import { queryOptions } from "@tanstack/react-query";
import { getStats } from "./discord.functions";
import { getSession } from "./session.functions";
import { getGuildOverview } from "./guild.functions";
import { getTeam } from "./team.functions";
import { getNumbers } from "./numbers.functions";
import { getReviews } from "./reviews.functions";

export const statsQuery = queryOptions({ queryKey: ["stats"], queryFn: () => getStats(), staleTime: 60_000 });
// Asked again every minute while a page that uses it is open (and when the tab comes back), so a server's
// new name or icon shows up on the dashboard without logging in again.
export const sessionQuery = queryOptions({ queryKey: ["session"], queryFn: () => getSession(), staleTime: 30_000, refetchInterval: 60_000 });
export const guildQuery = (id: string) => queryOptions({
  queryKey: ["guild-overview", id],
  queryFn: () => getGuildOverview({ data: { id } }),
  staleTime: 30_000,
  // The banner, boosts and member counts keep up while the dashboard is open.
  refetchInterval: 60_000,
  retry: false,
});
/** The rival team for the dashboard's member list. Changes rarely, so it is asked for once in a while. */
export const teamQuery = queryOptions({ queryKey: ["team"], queryFn: () => getTeam(), staleTime: 10 * 60_000 });
/** rival in numbers (all-time totals by area). Null until the bot has them. */
export const numbersQuery = queryOptions({ queryKey: ["numbers"], queryFn: () => getNumbers(), staleTime: 60_000 });
/**
 * Reviews the servers themselves approved. An empty list until there are some. The server throws when
 * Discord couldn't be reached and it has nothing yet, so this asks again a moment later (up to eight
 * times, then every 20 seconds while it still has nothing) rather than showing no reviews until a refresh.
 */
export const reviewsQuery = queryOptions({
  queryKey: ["reviews"],
  queryFn: () => getReviews(),
  staleTime: 60_000,
  retry: 8,
  retryDelay: (n) => Math.min(1_200 * (n + 1), 6_000),
  refetchInterval: (q) => (q.state.status === "error" ? 20_000 : false),
});
