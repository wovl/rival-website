// Whether rival's owner is online on Discord, for the status dot on his picture in the "about hesis"
// card on the homepage. The bot answers at /api/public/owner (its modules/dashboard/ownerstatus.js)
// with one word read from Discord's gateway. The site's rule for status dots holds here too: the dot is
// drawn from this answer or not at all, so null (the bot didn't answer, or couldn't tell) draws nothing.
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

const answer = z.object({ status: z.enum(["online", "idle", "dnd", "offline"]).nullable() });
export type OwnerStatus = z.infer<typeof answer>["status"];

let cache: { at: number; status: OwnerStatus } | null = null;

export const getOwnerStatus = createServerFn({ method: "GET" }).handler(async (): Promise<OwnerStatus> => {
  if (cache && Date.now() - cache.at < 30_000) return cache.status;
  let status: OwnerStatus = null;
  try {
    const { botBase } = await import("./bot-base.server");
    const base = await botBase();
    if (base) {
      const res = await fetch(`${base.replace(/\/+$/, "")}/api/public/owner`, { signal: AbortSignal.timeout(5_000) });
      const parsed = res.ok ? answer.safeParse(await res.json()) : null;
      if (parsed?.success) status = parsed.data.status;
    }
  } catch {
    /* null: no dot */
  }
  cache = { at: Date.now(), status };
  return status;
});

export const ownerQuery = queryOptions({ queryKey: ["owner"], queryFn: () => getOwnerStatus(), staleTime: 60_000, refetchInterval: 60_000, refetchIntervalInBackground: false });
