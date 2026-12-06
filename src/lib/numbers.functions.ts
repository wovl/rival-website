// rival in numbers: all-time totals across every server, grouped by area (commands, tickets,
// giveaways, moderation…). The bot works them out (dist/modules/stats/botwide.js in the bot's
// repository) and answers at /api/public/stats/all; this reads that on the server and hands the site
// a checked copy. Totals only: no server, channel or person is named in them.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const stat = z.object({ label: z.string().max(80), value: z.number().finite(), unit: z.string().max(24).optional(), note: z.string().max(60).optional() });
const ranked = z.object({ title: z.string().max(60), rows: z.array(z.object({ name: z.string().max(64), value: z.number().finite(), tag: z.string().max(32).nullish() })).max(60) });
const area = z.object({
  id: z.string().regex(/^[a-z]{2,20}$/),
  label: z.string().max(40),
  icon: z.string().max(24),
  headline: z.object({ label: z.string().max(60), value: z.number().finite() }).nullish(),
  stats: z.array(stat).max(24),
  records: z.array(stat).max(12).default([]),
  top: ranked.nullish(),
  split: ranked.nullish(),
  series: z.object({ title: z.string().max(60), points: z.array(z.object({ day: z.string().max(10), value: z.number().finite() })).max(120) }).nullish(),
});
const numbers = z.object({ generatedAt: z.string().max(40), since: z.string().max(10).nullish(), areas: z.array(area).max(20) });

export type NumStat = z.infer<typeof stat>;
export type NumArea = z.infer<typeof area>;
export type Numbers = z.infer<typeof numbers>;

let cache: { at: number; data: Numbers | null } | null = null;

/**
 * The numbers, at most a minute old. Null when the bot can't be reached or is a version from before
 * it had them: every place that shows them is built to simply leave that part out.
 */
export const getNumbers = createServerFn({ method: "GET" }).handler(async (): Promise<Numbers | null> => {
  if (cache && Date.now() - cache.at < (cache.data ? 60_000 : 20_000)) return cache.data;
  let data: Numbers | null = cache?.data ?? null;
  try {
    const { botBase } = await import("./bot-base.server");
    const base = await botBase();
    if (base) {
      const res = await fetch(`${base.replace(/\/+$/, "")}/api/public/stats/all`, { signal: AbortSignal.timeout(7_000) });
      const parsed = res.ok ? numbers.safeParse(await res.json()) : null;
      if (parsed?.success) data = parsed.data;
      else if (!res.ok) data = null;
    }
  } catch {
    /* keep the last good copy */
  }
  cache = { at: Date.now(), data };
  return data;
});
