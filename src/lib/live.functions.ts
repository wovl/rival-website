// The live counters on /stats (hesis, 2026-11-23: "I wanna see the numbers go up, live, no refreshing").
// The bot answers at /api/public/stats/live (its modules/stats/live.js): commands run and messages
// counted to the last one, servers, members, people in voice, music playing, ping and uptime. This reads
// it on the site's server, checks its shape and keeps it two seconds, so however many people have the
// page open the bot is asked at most every two seconds per worker. Totals only: nobody is named.
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

const count = z.number().finite().nonnegative();
const live = z.object({
  at: z.number().finite(),
  commands: count.nullable(),
  messages: count.nullable(),
  // Messages counted in the last minute, from the bot's own samples of the total (null for a minute after it starts).
  messagesPerMinute: count.nullable().optional(),
  servers: count,
  members: count,
  inVoice: count.default(0),
  music: count.default(0),
  ping: z.number().finite(),
  uptime: count,
});
export type Live = z.infer<typeof live>;

let cache: { at: number; data: Live | null } | null = null;

export const getLive = createServerFn({ method: "GET" }).handler(async (): Promise<Live | null> => {
  if (cache && Date.now() - cache.at < 2_000) return cache.data;
  let data: Live | null = null;
  try {
    const { botBase } = await import("./bot-base.server");
    const base = await botBase();
    if (base) {
      const res = await fetch(`${base.replace(/\/+$/, "")}/api/public/stats/live`, { signal: AbortSignal.timeout(4_000) });
      const parsed = res.ok ? live.safeParse(await res.json()) : null;
      if (parsed?.success) data = parsed.data;
    }
  } catch {
    /* null: the page says the bot isn't answering */
  }
  cache = { at: Date.now(), data };
  return data;
});

/** How often the page asks. The numbers glide from one answer to the next over the same time. */
export const LIVE_EVERY = 3_000;
export const liveQuery = queryOptions({
  queryKey: ["live"],
  queryFn: () => getLive(),
  refetchInterval: LIVE_EVERY,
  refetchIntervalInBackground: false,
  staleTime: 0,
});
