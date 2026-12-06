import { PREMIUM_ON } from "@/lib/premium-switch";
import { createFileRoute } from "@tanstack/react-router";
import changelog from "@/data/changelog.json";
import { RIVALS } from "@/data/compare";
import { DOCS } from "@/data/docs";
import { UPDATED as LEGAL_UPDATED } from "@/data/legal";

/**
 * /sitemap.xml, per the Sitemaps protocol (sitemaps.org), linked from public/robots.txt. hesis asked for it on
 * 2026-11-26 from an "is it agent ready" scan.
 *
 * It is built on every request from the same data the pages are, so it follows them by itself: every docs page
 * (DOCS), every changelog release (changelog.json), every comparison (RIVALS), and the servers listed on Discover
 * (read from discover_servers; if that read fails the rest is still sent). Only public pages are listed, always
 * on https://rival.cx. Left out on purpose: the dashboard, sign-in and welcome steps, ticket transcripts (their
 * link is their only key), support threads (people's own questions), the "new" forms and every /api route.
 * A new public page needs a line in PAGES.
 */
const ORIGIN = "https://rival.cx";

type Entry = { path: string; lastmod?: string | undefined; changefreq?: "daily" | "weekly" | "monthly"; priority?: number };

const releases = changelog as { number: number; date?: string }[];
const newest = releases[0]?.date;

const PAGES: Entry[] = [
  { path: "/", lastmod: newest, changefreq: "daily", priority: 1 },
  { path: "/commands", lastmod: newest, changefreq: "weekly", priority: 0.9 },
  ...(PREMIUM_ON ? [{ path: "/premium", changefreq: "monthly", priority: 0.9 } as Entry] : []),
  { path: "/docs", lastmod: newest, changefreq: "weekly", priority: 0.8 },
  { path: "/docs/answers", changefreq: "weekly", priority: 0.5 },
  { path: "/changelog", lastmod: newest, changefreq: "daily", priority: 0.7 },
  { path: "/compare", changefreq: "monthly", priority: 0.6 },
  { path: "/discover", changefreq: "daily", priority: 0.6 },
  { path: "/status", changefreq: "daily", priority: 0.5 },
  { path: "/stats", changefreq: "daily", priority: 0.4 },
  { path: "/leaderboards", changefreq: "daily", priority: 0.4 },
  { path: "/embed", changefreq: "monthly", priority: 0.4 },
  { path: "/support", changefreq: "weekly", priority: 0.4 },
  { path: "/terms", lastmod: LEGAL_UPDATED, changefreq: "monthly", priority: 0.3 },
  { path: "/privacy", lastmod: LEGAL_UPDATED, changefreq: "monthly", priority: 0.3 },
];

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const day = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : undefined);

/** Servers on Discover, newest data the site has. Empty when the listings can't be read. */
async function discoverEntries(): Promise<Entry[]> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const read = supabaseAdmin.from("discover_servers").select("guild_id, created_at").order("members", { ascending: false }).limit(500);
    const timeout = new Promise<{ data: null }>((resolve) => setTimeout(() => resolve({ data: null }), 3000));
    const { data } = (await Promise.race([read, timeout])) as { data: { guild_id: string; created_at: string | null }[] | null };
    return (data ?? [])
      .filter((row) => /^\d{17,20}$/.test(row.guild_id))
      .map((row) => ({ path: `/discover/${row.guild_id}`, lastmod: day(row.created_at ?? undefined), changefreq: "weekly" as const, priority: 0.3 }));
  } catch {
    return [];
  }
}

export function buildSitemap(extra: Entry[] = []) {
  const entries: Entry[] = [
    ...PAGES,
    ...DOCS.filter((d) => d.slug !== "terms" && d.slug !== "privacy").map((d) => ({ path: `/docs/${d.slug}`, changefreq: "monthly" as const, priority: 0.6 })),
    ...releases.map((r) => ({ path: `/changelog/${r.number}`, lastmod: day(r.date), changefreq: "monthly" as const, priority: 0.4 })),
    ...RIVALS.map((r) => ({ path: `/compare/${r.slug}`, changefreq: "monthly" as const, priority: 0.5 })),
    ...extra,
  ];
  const seen = new Set<string>();
  const urls = entries.filter((e) => !seen.has(e.path) && seen.add(e.path)).map((e) => [
    "  <url>",
    `    <loc>${xml(ORIGIN + e.path)}</loc>`,
    e.lastmod ? `    <lastmod>${day(e.lastmod)}</lastmod>` : null,
    e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
    e.priority != null ? `    <priority>${e.priority.toFixed(1)}</priority>` : null,
    "  </url>",
  ].filter(Boolean).join("\n"));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => new Response(buildSitemap(await discoverEntries()), {
        status: 200,
        headers: {
          "content-type": "application/xml; charset=utf-8",
          // An hour in shared caches: new docs, releases and listings show up within one.
          "cache-control": "public, max-age=600, s-maxage=3600",
        },
      }),
    },
  },
});
