// How many people have rival Premium right now, for the plans on the homepage (hesis, 21:43 on 2026-11-24:
// "the join subscribers should detect how many people have rival premium"). The bot counts it
// (GET /api/public/premium, core/premium.js memberCount: everyone with a live purchase or grant, once each);
// this reads it on the site's server and keeps it a minute. Null when the bot isn't answering: the page then
// leaves the number out rather than guess one.
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

let cache: { at: number; data: number | null } | null = null;

export const getPremiumMembers = createServerFn({ method: "GET" }).handler(async (): Promise<number | null> => {
  if (cache && Date.now() - cache.at < 60_000) return cache.data;
  let data: number | null = null;
  try {
    const { botBase } = await import("./bot-base.server");
    const base = await botBase();
    if (base) {
      const res = await fetch(`${base.replace(/\/+$/, "")}/api/public/premium`, { signal: AbortSignal.timeout(4_000) });
      if (res.ok) {
        const body = (await res.json()) as { members?: unknown };
        if (typeof body.members === "number" && Number.isFinite(body.members) && body.members >= 0) data = Math.floor(body.members);
      }
    }
  } catch {
    /* null: no number shown */
  }
  // A miss is kept only 15 seconds, so the number comes back soon after the bot does.
  cache = { at: data === null ? Date.now() - 45_000 : Date.now(), data };
  return data;
});

export const premiumMembersQuery = queryOptions({
  queryKey: ["premium-members"],
  queryFn: () => getPremiumMembers(),
  staleTime: 30_000,
  refetchInterval: 60_000,
  refetchIntervalInBackground: false,
});
