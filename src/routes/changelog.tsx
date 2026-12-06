import { Link, createFileRoute } from "@tanstack/react-router";
import { UpdateArt } from "@/components/update-art";
import { CheckCheck, ChevronLeft, Ellipsis, Link2, Rss } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { shortDate, tone } from "@/components/rival-home";
import { markSeen, readSeen } from "@/components/site-shell";
import { PREFIX, SUPPORT_URL } from "@/lib/site";
import { UPDATES, type Update } from "@/lib/changelog";

export const Route = createFileRoute("/changelog")({
  head: () => ({
    meta: [
      { title: "Updates — rival" },
      { name: "description", content: "Every rival release, fix and change worth knowing about, newest first." },
      { property: "og:title", content: "rival updates" },
      { property: "og:description", content: "Every release, fix and change worth knowing about." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Updates,
});

type Kind = "all" | "new" | "improved" | "fixed";
/** A release's kind from its first tag: the bot writes New, Improvement / Improved / Changed, Fix / Fixed. */
const kindOf = (u: Update): Exclude<Kind, "all"> => (/^new/i.test(u.tags[0] ?? "") ? "new" : /^fix/i.test(u.tags[0] ?? "") ? "fixed" : "improved");
const KINDS: [Kind, string][] = [["all", "All"], ["new", "New"], ["improved", "Improved"], ["fixed", "Fixed"]];
const plain = (s: string) => s.replace(/\{p\}/g, PREFIX).replace(/\*\*/g, "").replace(/`/g, "");
/** A headline cut at a word near 120 characters, so a row stays three or four lines on a phone. */
const brief = (s: string) => {
  const t = plain(s);
  if (t.length <= 128) return t;
  const cut = t.slice(0, 120);
  return `${cut.slice(0, Math.max(60, cut.lastIndexOf(" "))).replace(/[,;:.]$/, "")}…`;
};
/** How many rows are drawn to begin with; the rest come 40 at a time. */
const PAGE = 40;

/**
 * Updates since 2026-12-04 (hesis, with a recording of an "updates" list: "the updates page… redo it to look like
 * that"): one list, newest first. A round back button, the name in the middle and a round menu button on top; pill
 * tabs for the kind of update; then a row per release: its number as the artwork, its title in white running into its
 * headline, the date in grey, a dot while you haven't seen it, and a menu to copy its link. A row opens the release
 * (changelog_.$number.tsx). "Seen" is the highest number this browser has had the list open for
 * (localStorage rival:updates-seen); opening the list marks everything seen two seconds later, so the dots can be
 * noticed first. The same notes the bot posts with /info changelog, from src/data/changelog.json.
 */
function Updates() {
  const [kind, setKind] = useState<Kind>("all");
  const [seen, setSeen] = useState<number | null>(null);
  const [menu, setMenu] = useState<number | "page" | null>(null);
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => {
    setSeen(readSeen());
    const t = window.setTimeout(() => { if (UPDATES[0]) markSeen(UPDATES[0].number); }, 2000);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    if (menu === null) return;
    const close = () => setMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, { passive: true });
    return () => { window.removeEventListener("click", close); window.removeEventListener("scroll", close); };
  }, [menu]);
  const list = useMemo(() => (kind === "all" ? UPDATES : UPDATES.filter((u) => kindOf(u) === kind)), [kind]);
  const counts = useMemo(() => ({ all: UPDATES.length, new: UPDATES.filter((u) => kindOf(u) === "new").length, improved: UPDATES.filter((u) => kindOf(u) === "improved").length, fixed: UPDATES.filter((u) => kindOf(u) === "fixed").length }), []);
  const copy = (n: number) => {
    void navigator.clipboard?.writeText(`${window.location.origin}/changelog/${n}`).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy the link"));
  };
  const allRead = () => { if (UPDATES[0]) { markSeen(UPDATES[0].number); setSeen(UPDATES[0].number); } toast.success("All caught up"); };
  return (
    <main className="rl-wrap" style={{ maxWidth: 820, position: "relative" }}>
      <header className="rl-pagehead">
        <Link to="/" className="rl-round" aria-label="Back to home"><ChevronLeft aria-hidden /></Link>
        <h1>Updates</h1>
        <button type="button" className="rl-round" aria-label="More" aria-haspopup="menu" aria-expanded={menu === "page"} onClick={(e) => { e.stopPropagation(); setMenu(menu === "page" ? null : "page"); }}><Ellipsis aria-hidden /></button>
        {menu === "page" && (
          <div className="rl-menu" role="menu">
            <button type="button" role="menuitem" onClick={allRead}><CheckCheck aria-hidden /> Mark all as seen</button>
            <a role="menuitem" href={SUPPORT_URL} target="_blank" rel="noreferrer"><Rss aria-hidden /> Get updates in Discord</a>
          </div>
        )}
      </header>
      <div className="rl-chips" role="tablist" aria-label="Kind of update" style={{ marginTop: 6, marginBottom: 10 }}>
        {KINDS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={kind === id} className="rl-chip" data-on={kind === id || undefined} onClick={() => { setKind(id); setLimit(PAGE); }}>{label} <small>{counts[id]}</small></button>
        ))}
      </div>
      <ul className="rl-list">
        {list.slice(0, limit).map((u) => {
          const unread = seen !== null && u.number > seen;
          return (
            <li key={u.number} className="rl-item" data-read={seen !== null && !unread ? "" : undefined} style={{ position: "relative" }}>
              <UpdateArt u={u} size="sm" />
              <Link to="/changelog/$number" params={{ number: String(u.number) }} className="rl-item-text">
                <b>{u.title}.</b> <span>{brief(u.headline)}</span> <span className="rl-when">• <time dateTime={u.date}>{shortDate(u.date)}</time></span>
              </Link>
              <span className="rl-item-end">
                {unread && <i className="rl-dot" aria-label="New" />}
                <button type="button" className="rl-more" aria-label={`More for update ${u.number}`} aria-haspopup="menu" aria-expanded={menu === u.number} onClick={(e) => { e.stopPropagation(); setMenu(menu === u.number ? null : u.number); }}><Ellipsis aria-hidden /></button>
              </span>
              {menu === u.number && (
                <div className="rl-menu" role="menu" style={{ top: 44, right: 0 }}>
                  <button type="button" role="menuitem" onClick={() => copy(u.number)}><Link2 aria-hidden /> Copy link</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {list.length > limit && (
        <div style={{ display: "grid", placeItems: "center", marginTop: 18 }}>
          <button type="button" className="rl-btn rl-btn-md rl-btn-ghost" onClick={() => setLimit((n) => n + PAGE)}>Show older updates</button>
        </div>
      )}
    </main>
  );
}
