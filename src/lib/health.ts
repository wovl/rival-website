// The bot's own health, read from the bot through the site (/api/public/health): whether it answered,
// its gateway ping, and what it has loaded. The status page shows all of it; the homepage's hero and
// the footer show whether rival is online. Asked again every 20 seconds while a page that uses it is open.
type Svc = { ok: boolean; ms: number };
export type Health = {
  ok: boolean;
  at: number;
  uptime: number;
  ws: number;
  services: { gateway: Svc; database: Svc; cache: Svc; commands: Svc & { count?: number }; music: Svc & { players?: number }; dashboard: Svc };
  shards: { id: number; ping: number; status: number; guilds: number; users?: number }[];
  servers: number;
  users: number;
  memory: number;
  history: [number, number, number, number][];
};

export const healthQuery = {
  queryKey: ["health"],
  queryFn: async (): Promise<Health | null> => {
    const r = await fetch("/api/public/health").catch(() => null);
    if (!r?.ok) return null;
    return (await r.json()) as Health;
  },
  refetchInterval: 20_000,
  staleTime: 10_000,
};

/** What to say about the bot in one word: online with its ping, not answering, or still being asked. */
export function botState(health: Health | null | undefined, fetched: boolean): { state: "up" | "down" | "wait"; label: string; ping: number | null } {
  if (health) {
    const ping = Number.isFinite(health.ws) && health.ws > 0 ? Math.round(health.ws) : null;
    return health.ok === false ? { state: "down", label: "Having trouble", ping } : { state: "up", label: "Online", ping };
  }
  return fetched ? { state: "down", label: "Not answering", ping: null } : { state: "wait", label: "Checking", ping: null };
}
