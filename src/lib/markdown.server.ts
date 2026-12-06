/**
 * Pages as markdown, for AI agents and tools that ask for it (hesis, 2026-11-26, from an isitagentready.com scan:
 * "Site returned status 406 for markdown request").
 *
 * A request whose Accept header prefers text/markdown over text/html gets a markdown version of the page
 * (src/server.ts asks wantsMarkdown first, before the app renders anything). Browsers ask for HTML first,
 * so they never see this. The markdown is written from the same data the pages are drawn from, not scraped
 * from the HTML: docs pages from DOCS, the command list from commands.json, the changelog, Premium's plans
 * and limits, the comparisons and the legal pages. Any other page gets its title and description from the
 * rendered HTML and a link to it, with the HTML's own status (so a missing page is still a 404).
 *
 * Nothing private is here: only pages anyone can open. The dashboard, transcripts and support threads get
 * the short fallback (title and link), never their contents.
 */
import { PREMIUM_ON } from "@/lib/premium-switch";
import changelog from "@/data/changelog.json";
import commands from "@/data/commands.json";
import premium from "@/data/premium.json";
import { REVIEWED, RIVALS, type Rival } from "@/data/compare";
import { DOC_GROUPS, DOCS, type Block } from "@/data/docs";
import { PRIVACY, TERMS, UPDATED as LEGAL_UPDATED, type LegalDoc } from "@/data/legal";
import { INVITE_URL, SUPPORT_URL } from "@/lib/site";

const ORIGIN = "https://rival.cx";
const PREFIX = ",";

/* ------------------------------------------------------------------ asking */

/** The q value a media range gets in an Accept header (0 when absent). */
function weight(accept: string, type: string): number {
  let best = 0;
  for (const part of accept.split(",")) {
    const [range, ...params] = part.trim().toLowerCase().split(";").map((s) => s.trim());
    if (!range) continue;
    const q = Number(params.find((p) => p.startsWith("q="))?.slice(2) ?? 1);
    const fits = range === type || (range === `${type.split("/")[0]}/*`);
    if (fits && Number.isFinite(q)) best = Math.max(best, range === type ? q : Math.min(q, 0.001));
  }
  return best;
}

/** Does this request want markdown rather than HTML? Only for pages: never the API, server functions or files. */
export function wantsMarkdown(request: Request): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  const accept = request.headers.get("accept") ?? "";
  const md = Math.max(weight(accept, "text/markdown"), weight(accept, "text/x-markdown"));
  if (md <= 0) return false;
  const path = new URL(request.url).pathname;
  if (path.startsWith("/api/") || path.startsWith("/_server") || path.startsWith("/.well-known/")) return false;
  if (/\.[a-z0-9]{2,5}$/i.test(path)) return false;
  return md >= weight(accept, "text/html");
}

/* ------------------------------------------------------------------ writing */

const money = (pence: number) => `£${(pence / 100).toFixed(2)}`;
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const head = (title: string, path: string, lead?: string) => [`# ${title}`, "", `Source: ${ORIGIN}${path}`, ...(lead ? ["", lead] : []), ""].join("\n");
const rounded = (n: number) => `${(Math.floor(n / 100) * 100).toLocaleString("en-GB")}+`;

function blocks(body: Block[]): string {
  const out: string[] = [];
  for (const b of body) {
    switch (b.t) {
      case "p": out.push(b.v); break;
      case "h": out.push(`## ${b.v}`); break;
      case "ul": out.push(b.v.map((x) => `- ${x}`).join("\n")); break;
      case "ol": out.push(b.v.map((x, i) => `${i + 1}. ${x}`).join("\n")); break;
      case "code": out.push("```\n" + b.v + "\n```"); break;
      case "qa": out.push(b.v.map(([q, a]) => `**${q}**\n\n${a}`).join("\n\n")); break;
      case "tip": out.push(`> **${b.tone === "warn" ? "Warning" : "Tip"}:** ${b.v}`); break;
      case "table": out.push([`| ${b.head.map(cell).join(" | ")} |`, `| ${b.head.map(() => "---").join(" | ")} |`, ...b.rows.map((r) => `| ${r.map(cell).join(" | ")} |`)].join("\n")); break;
      case "cards": out.push(b.v.map(([t, d]) => `- **${t}**: ${d}`).join("\n")); break;
      case "stats": out.push(b.v.map(([k, v]) => `- ${k}: ${v}`).join("\n")); break;
      case "chat": out.push(`${b.title ? `**${b.title}**\n\n` : ""}\`${b.cmd}\`\n\n> ${b.reply.split("\n").join("\n> ")}`); break;
    }
  }
  return out.join("\n\n");
}

type Command = { n: string; m: string; s: boolean; d: string; u: string | null; p: boolean; pr: boolean; sn: string; a: string[] };
const COMMANDS = commands as Command[];

type Update = { number: number; version: string; date?: string; title: string; headline?: string; tags?: string[]; sections?: { title: string; items: (string | { text: string; how?: string })[] }[] };
const UPDATES = changelog as Update[];
function release(u: Update, level = 2): string {
  const h = "#".repeat(level);
  const lines = [`${h} #${u.number}: ${u.title}`, "", `Version ${u.version}${u.date ? `, ${u.date}` : ""}${u.tags?.length ? ` (${u.tags.join(", ")})` : ""}`];
  if (u.headline) lines.push("", u.headline);
  for (const s of u.sections ?? []) {
    lines.push("", `${h}# ${s.title}`, "");
    for (const item of s.items) {
      const text = typeof item === "string" ? item : item.text;
      const how = typeof item === "string" ? null : item.how;
      lines.push(`- ${text.replace(/\{p\}/g, PREFIX)}${how ? ` (${how.replace(/\{p\}/g, PREFIX)})` : ""}`);
    }
  }
  return lines.join("\n");
}

const PLANS = premium.plans as Record<string, { label: string; price: number; interval: string | null }>;
const SOLD = premium.sold as string[];
const LIMITS = premium.limits as Record<string, { free: number; premium: number }>;
const PERKS = premium.perks as { title: string; text: string }[];
const priceLine = `${money(PLANS["monthly"]!.price)} a month or ${money(PLANS["yearly"]!.price)} a year`;

function fillRival(text: string): string {
  const aiPerk = PERKS.find((p) => p.title === "3× AI")?.text ?? "";
  const aiDaily = aiPerk.match(/(\d+) a day instead of (\d+)/);
  const values: Record<string, string> = {
    price: priceLine,
    commands: rounded(COMMANDS.length),
    servers: "rival is the newer, smaller bot.",
    backups: `${LIMITS["backups"]?.free} free, ${LIMITS["backups"]?.premium} with Premium.`,
    autoresponders: `${LIMITS["autoresponders"]?.free} free, ${LIMITS["autoresponders"]?.premium} with Premium.`,
    ai: aiDaily ? `Free: ${aiDaily[2]} questions and images a day, ${aiDaily[1]} with Premium. No voting.` : "Free with a daily allowance, more with Premium. No voting.",
  };
  return text.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all);
}

function legal(doc: LegalDoc, path: string): string {
  const lines = [head(doc.title, path, doc.lead), `Last updated: ${LEGAL_UPDATED}`, "", "## In short", "", ...doc.short.map((s) => `- ${s}`)];
  for (const s of doc.sections) {
    lines.push("", `## ${s.title}`, "");
    for (const b of s.body) lines.push(b.t === "ul" ? b.v.map((x) => `- ${x}`).join("\n") : b.t === "h" ? `### ${b.v}` : b.v, "");
  }
  return lines.join("\n");
}

const MODULES = [...new Set(COMMANDS.map((c) => c.m))];

/** The markdown for a path, or null when it has no written version (the caller falls back to the HTML's title). */
/** While Premium is off, no line of the markdown names it. */
export function pageMarkdown(path: string): string | null {
  const md = pageMarkdownAll(path);
  if (md === null || PREMIUM_ON) return md;
  return md.split("\n").filter((line) => !/premium/i.test(line)).join("\n").replace(/\n{3,}/g, "\n\n");
}
function pageMarkdownAll(path: string): string | null {
  const p = path.replace(/\/+$/, "") || "/";
  if (p === "/") {
    return [
      head("rival", "/", "rival is an all-in-one Discord bot: moderation and security, tickets, giveaways, VoiceMaster, music, leveling, welcome messages, logging, social feeds, AI, lookups, an economy and much more, set up from Discord or from the dashboard at rival.cx."),
      "## What it does",
      "",
      `- ${rounded(COMMANDS.length)} commands across ${MODULES.length} modules (${MODULES.join(", ")}), as prefix commands (\`${PREFIX}\` by default) and slash commands.`,
      "- Security: antinuke, automod, a join gate (verification), fake permissions and a honeypot channel.",
      "- Community: tickets, giveaways, leveling with reward roles, welcome, goodbye and boost messages with picture cards, starboard, reaction roles, counting, sticky messages, autoresponders and social feeds.",
      "- Voice: VoiceMaster join-to-create channels and a music player with a 24/7 channel.",
      "- A web dashboard for every setting, Server Settings laid out like Discord's, and an assistant that can make changes for you.",
      "- An AI that answers questions with maps, pictures and links when they help.",
      "",
      "## Price",
      "",
      `Free to add and use. Premium is optional: ${priceLine}. See ${ORIGIN}/premium.`,
      "",
      "## Links",
      "",
      `- Add rival to a server: ${INVITE_URL}`,
      `- Dashboard: ${ORIGIN}/dashboard`,
      `- Commands: ${ORIGIN}/commands`,
      `- Docs: ${ORIGIN}/docs`,
      `- Changelog: ${ORIGIN}/changelog`,
      `- Status: ${ORIGIN}/status`,
      `- Support server: ${SUPPORT_URL}`,
      `- Every page: ${ORIGIN}/sitemap.xml`,
      "",
    ].join("\n");
  }
  if (p === "/commands") {
    const lines = [head("rival commands", "/commands", `Every public command (${COMMANDS.length.toLocaleString("en-GB")}), by module. Prefix commands start with \`${PREFIX}\` by default; commands with a slash form can also be used as /commands.`)];
    for (const m of MODULES) {
      lines.push(`## ${m}`, "");
      for (const c of COMMANDS.filter((x) => x.m === m)) {
        const usage = `${PREFIX}${c.u ?? c.n}`;
        const notes = [c.s ? `slash: /${c.sn.replace(/ run$/, "")}` : null, c.a?.length ? `aliases: ${c.a.join(", ")}` : null, c.p ? "needs a Discord permission" : null, c.pr ? "Premium" : null].filter(Boolean);
        lines.push(`- \`${usage}\`: ${c.d}${notes.length ? ` (${notes.join("; ")})` : ""}`);
      }
      lines.push("");
    }
    return lines.join("\n");
  }
  if (p === "/premium" && !PREMIUM_ON) return [head("rival Premium", "/premium", "Premium is switched off for now. Everything it added is free for everyone until it comes back."), ""].join("\n");
  if (p === "/premium") {
    const lines = [head("rival Premium", "/premium", "rival is free. Premium adds bigger limits and extras, for one server per plan."), "## Plans", ""];
    for (const id of SOLD) {
      const plan = PLANS[id];
      if (plan) lines.push(`- ${plan.label}: ${money(plan.price)}${plan.interval ? ` a ${plan.interval}` : ""}`);
    }
    lines.push("", "## What Premium adds", "", ...PERKS.map((x) => `- **${x.title}**: ${x.text}`), "", "## Limits", "", "| Limit | Free | Premium |", "| --- | --- | --- |");
    for (const [k, v] of Object.entries(LIMITS)) lines.push(`| ${k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (s) => s.toUpperCase())} | ${v.free} | ${v.premium} |`);
    return lines.join("\n") + "\n";
  }
  if (p === "/docs") {
    const lines = [head("rival docs", "/docs", "How to set up and use rival.")];
    for (const g of DOC_GROUPS) {
      const pages = DOCS.filter((d) => d.group === g && d.slug !== "terms" && d.slug !== "privacy");
      if (!pages.length) continue;
      lines.push(`## ${g}`, "", ...pages.map((d) => `- [${d.title}](${ORIGIN}/docs/${d.slug}): ${d.blurb}`), "");
    }
    return lines.join("\n");
  }
  const doc = /^\/docs\/([a-z0-9-]+)$/.exec(p);
  if (doc) {
    const d = DOCS.find((x) => x.slug === doc[1]);
    return d ? [head(d.title, p, d.blurb), blocks(d.body), ""].join("\n") : null;
  }
  if (p === "/changelog") return [head("rival changelog", p, "Every release, newest first."), ...UPDATES.map((u) => release(u)), ""].join("\n\n");
  const rel = /^\/changelog\/(\d+)$/.exec(p);
  if (rel) {
    const u = UPDATES.find((x) => x.number === Number(rel[1]));
    return u ? [head(`rival update #${u.number}: ${u.title}`, p), release(u, 2).split("\n").slice(1).join("\n"), ""].join("\n") : null;
  }
  if (p === "/compare") {
    return [head("rival compared", p, `rival beside other Discord bots, from each one's own site (last read ${REVIEWED}).`), ...RIVALS.map((r) => `- [rival vs ${r.name}](${ORIGIN}/compare/${r.slug}): ${fillRival(r.blurb)}`), ""].join("\n");
  }
  const cmp = /^\/compare\/([a-z0-9-]+)$/.exec(p);
  if (cmp) {
    const r: Rival | undefined = RIVALS.find((x) => x.slug === cmp[1]);
    if (!r) return null;
    return [
      head(`rival vs ${r.name}`, p, fillRival(r.intro)),
      `| | rival | ${cell(r.name)} |`, "| --- | --- | --- |",
      ...r.rows.map((row) => `| ${cell(row.category)} | ${cell(fillRival(row.bounty))} | ${cell(fillRival(row.other))} |`),
      "", "## Why rival", "", ...r.why.map((w) => `- **${w.title}**: ${fillRival(w.text)}`),
      "", "## rival fits if", "", ...r.fitBounty.map((x) => `- ${fillRival(x)}`),
      "", `## ${r.name} fits if`, "", ...r.fitOther.map((x) => `- ${fillRival(x)}`),
      "", `## Sources (read ${REVIEWED})`, "", ...r.sources.map((s) => `- [${s.label}](${s.url})`),
      "", `rival is not affiliated with ${r.name}. Names and logos belong to their owners.`, "",
    ].join("\n");
  }
  if (p === "/terms") return legal(TERMS, p);
  if (p === "/privacy") return legal(PRIVACY, p);
  if (p === "/status") return [head("rival status", p, "Whether rival's gateway, commands, database, cache and music are answering, measured live."), `The same data as JSON: ${ORIGIN}/api/public/health (cached about 20 seconds; please poll once a minute at most).`, ""].join("\n");
  if (p === "/stats") return [head("rival live stats", p, "Commands run, messages counted, servers, members and more, read live from the bot."), `Server and member counts as JSON: ${ORIGIN}/api/public/stats`, ""].join("\n");
  return null;
}

/** For pages with no written version: the rendered page's title and description, and a link. */
export function fallbackMarkdown(path: string, html: string): string {
  const pick = (re: RegExp) => re.exec(html)?.[1]?.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim() ?? "";
  const title = pick(/<title[^>]*>([^<]*)<\/title>/i) || "rival";
  const desc = pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || pick(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  return [head(title, path, desc || undefined), "This page is interactive; open the link above in a browser to use it.", "", `Every page with a written version: ${ORIGIN}/sitemap.xml`, ""].join("\n");
}

/** The response: markdown, its size in tokens (roughly four characters each), and Vary so caches keep both. */
export function markdownResponse(body: string, status: number, head = false): Response {
  return new Response(head ? null : body, {
    status,
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "vary": "Accept",
      "x-markdown-tokens": String(Math.ceil(body.length / 4)),
      "cache-control": status === 200 ? "public, max-age=300" : "no-store",
    },
  });
}
