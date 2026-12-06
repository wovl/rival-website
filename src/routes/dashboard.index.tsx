import { Link, createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Plus, Search, Server, X } from "lucide-react";
import { useState } from "react";
import { DiscordIcon } from "@/components/icons";
import { Header, TabBar } from "@/components/site-shell";
import { GuildIcon } from "@/components/dashboard/shell";
import { sessionQuery } from "@/lib/queries";
import { SUPPORT_URL } from "@/lib/site";

export const Route = createFileRoute("/dashboard/")({
  head: () => ({
    meta: [
      { title: "Your servers — rival dashboard" },
      { name: "description", content: "Pick a server to manage, or add rival to one you run." },
      { property: "og:title", content: "Your servers — rival dashboard" },
      { property: "og:description", content: "Pick a server to manage, or add rival to one you run." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ServerList,
});

type Filter = "all" | "with" | "add";
// Through our own login route, so Discord sends them back to this server's dashboard once rival is added.
const addUrl = (id: string) => `/api/public/auth/login?add=${id}`;

/**
 * Your servers, in the public pages' frame and look (hesis, 01:31 on 2026-12-05: "make the entire dashboard match the
 * homepage design"): the bar with rival's picture, a search field, pill tabs with counts, the servers rival is in as
 * square cards you open, and the ones it is not in yet as rows with an Add button.
 */
function ServerList() {
  const { data: session } = useSuspenseQuery(sessionQuery);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  if (!session) return null;
  const q = query.trim().toLowerCase();
  // Servers with rival first, then the rest, both alphabetical.
  const all = [...session.guilds].sort((a, b) => Number(b.hasBot) - Number(a.hasBot) || a.name.localeCompare(b.name));
  const withBot = all.filter((g) => g.hasBot);
  const without = all.filter((g) => !g.hasBot);
  const match = (g: (typeof all)[number]) => !q || g.name.toLowerCase().includes(q);
  const open = filter === "add" ? [] : withBot.filter(match);
  const add = filter === "with" ? [] : without.filter(match);
  const role = (g: (typeof all)[number]) => (g.owner ? "Owner" : g.staff ? "Staff" : "Manager");
  const tabs: { id: Filter; label: string; count: number }[] = [{ id: "all", label: "All", count: all.length }, { id: "with", label: "With rival", count: withBot.length }, { id: "add", label: "Add rival", count: without.length }];

  return (
    <div className="rl-page rd-pick">
      <Header />
      <main className="rl-wrap rd-pick-main">
        <header className="rd-pick-head">
          <h1>Your servers</h1>
          <p>Pick a server to manage, or add rival to one you run.</p>
        </header>
        <label className="rl-search">
          <Search aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your servers" aria-label="Search your servers" autoComplete="off" spellCheck={false} />
          {query && <button type="button" aria-label="Clear the search" onClick={() => setQuery("")}><X /></button>}
        </label>
        <div className="rl-chips" role="tablist" aria-label="Which servers" style={{ marginTop: 14 }}>
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={filter === t.id} className="rl-chip" data-on={filter === t.id || undefined} onClick={() => setFilter(t.id)}>{t.label} <small>{t.count}</small></button>
          ))}
          <i className="rl-chip-rule" aria-hidden />
          <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="rl-chip rl-chip-line"><DiscordIcon className="size-[15px]" /> Support</a>
          <Link to="/docs" className="rl-chip rl-chip-line"><BookOpen aria-hidden /> Docs</Link>
        </div>

        {open.length > 0 && (
          <section className="rl-sec">
            <div className="rl-sec-head"><div><h2>With rival</h2><p>Open one to change its settings.</p></div></div>
            <div className="rd-servers">
              {open.map((g, i) => (
                <Link key={g.id} to="/dashboard/$guildId/$tab" params={{ guildId: g.id, tab: "overview" }} className="rd-server g-rise" style={{ animationDelay: `${Math.min(i, 8) * 20}ms` }}>
                  <span className="rd-server-art"><GuildIcon g={g} size={256} className="rd-server-img" /><i aria-hidden><ArrowRight /></i></span>
                  <b>{g.name}</b>
                  <small>{role(g)}</small>
                </Link>
              ))}
            </div>
          </section>
        )}

        {add.length > 0 && (
          <section className="rl-sec">
            <div className="rl-sec-head"><div><h2>Add rival</h2><p>Servers you run that rival isn't in yet.</p></div></div>
            <div className="rd-card rd-rows">
              {add.map((g) => (
                <a key={g.id} href={addUrl(g.id)} className="rd-rowlink">
                  <GuildIcon g={g} size={128} className="rd-row-thumb" />
                  <span className="min-w-0 flex-1"><b>{g.name}</b><small>{role(g)}</small></span>
                  <span className="rd-do"><Plus aria-hidden /> Add</span>
                </a>
              ))}
            </div>
          </section>
        )}

        {!open.length && !add.length && (
          <div className="rd-card rd-none">
            <span aria-hidden><Server /></span>
            <b>{q ? `No servers match “${query}”` : filter === "with" ? "rival isn't in any of your servers yet" : "Nothing here"}</b>
            <p>{q ? "Check the spelling, or switch to All." : "You see servers where you're the owner or have Manage Server."}</p>
          </div>
        )}
      </main>
      <TabBar />
    </div>
  );
}
