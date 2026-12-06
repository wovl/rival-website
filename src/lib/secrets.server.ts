// Server-only. Site settings that can't be typed into the host's secret store from a phone are kept in
// the private `site_secrets` table (RLS on, no policies, anon/authenticated revoked) and read here with
// the service role. A value in that table wins over an environment variable of the same name, so it can
// be rotated without a redeploy; if the table can't be reached, the environment variable is used.

type Cache = { at: number; values: Record<string, string> };
let cache: Cache | null = null;
let inflight: Promise<Record<string, string>> | null = null;
const TTL = 5 * 60_000;

async function load(): Promise<Record<string, string>> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) return {};
  const headers: Record<string, string> = { apikey: key };
  if (!key.startsWith("sb_")) headers["Authorization"] = `Bearer ${key}`;
  const res = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/site_secrets?select=name,value`, { headers, signal: AbortSignal.timeout(4_000) });
  if (!res.ok) throw new Error(`site_secrets ${res.status}`);
  const rows = (await res.json()) as { name: string; value: string }[];
  return Object.fromEntries(rows.map((r) => [r.name, r.value]));
}

/** A server setting: the site_secrets table first, then the environment. Undefined when neither has it. */
export async function secret(name: string): Promise<string | undefined> {
  if (!cache || Date.now() - cache.at > TTL) {
    inflight ??= load()
      .then((values) => { cache = { at: Date.now(), values }; return values; })
      .catch((err) => { console.error("[secrets] falling back to environment:", err instanceof Error ? err.message : err); cache = { at: Date.now() - TTL + 30_000, values: cache?.values ?? {} }; return cache.values; })
      .finally(() => { inflight = null; });
    await inflight;
  }
  return cache?.values[name] || process.env[name] || undefined;
}
