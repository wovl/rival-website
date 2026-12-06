import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { UpdateArt } from "@/components/update-art";
import { ArrowLeft, ArrowRight, CalendarDays, ChevronLeft, ChevronRight, CirclePlus, Copy, Ellipsis, Hash, Link2, Share, Sparkles, Tag, Terminal, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { rich, slugify } from "@/components/g";
import { tone } from "@/components/rival-home";
import { AVATAR } from "@/components/site-shell";
import { INVITE_URL, PREFIX, SUPPORT_URL } from "@/lib/site";
import { UPDATES, findUpdate, itemHow, itemText, niceDate } from "@/lib/changelog";

export const Route = createFileRoute("/changelog_/$number")({
  loader: ({ params }) => {
    const update = findUpdate(Number(params.number));
    if (!update) throw notFound();
    return { number: update.number };
  },
  head: ({ loaderData }) => {
    const u = loaderData ? findUpdate(loaderData.number) : undefined;
    const title = u ? `${u.title} — rival changelog` : "Changelog — rival";
    return {
      meta: [
        { title },
        { name: "description", content: u?.headline.replace(/\*\*/g, "") ?? "rival release notes" },
        { property: "og:title", content: title },
        { property: "og:description", content: u?.headline.replace(/\*\*/g, "") ?? "rival release notes" },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: Release,
});

/**
 * One update, laid out like an event page in a music app (hesis, 2026-12-04, with a recording of Spotify's event
 * pages: "put more into them… show the functions, images, etc"). Top to bottom: the update's cover (UpdateArt) edge
 * to edge with its date on a tab and the title over its foot; the tags and section names as pills; the date, version
 * and number of changes; a row with rival, add, copy link, share and a menu; the summary; "Try it", the update's own
 * commands to copy; "What's in it", a row per section with rival's own icon; "Pictures", a card per section (and the
 * update's screenshots, first, when an update has `images`: [{ src, alt }]); "About this update"; then every change
 * written out, and the older and newer update. Every word and command comes from the update log; nothing is made up.
 */
const iconFor = (emoji: string | undefined) => (emoji ? `/images/icons/bot/${emoji}.png` : null);
const plain = (t: string) => t.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/\{p\}/g, PREFIX);
/** The bold lead-in of a change ("**Logs:** …" → "Logs"), else its first words. */
const gist = (t: string) => { const m = /^\*\*([^*]+?):?\*\*/.exec(t); const p = plain(m ? m[1]! : t); return p.length > 70 ? `${p.slice(0, 68)}…` : p; };

function Release() {
  const { number } = Route.useLoaderData();
  const u = findUpdate(number)!;
  const index = UPDATES.indexOf(u);
  const newer = UPDATES[index - 1];
  const older = UPDATES[index + 1];
  const [sheet, setSheet] = useState(false);
  const link = () => (typeof window === "undefined" ? `https://rival.cx/changelog/${u.number}` : window.location.href);
  const copy = (text: string, what = "Link copied") => { void navigator.clipboard?.writeText(text).then(() => toast.success(what), () => toast.error("Couldn't copy that")); };
  const share = () => {
    if (typeof navigator !== "undefined" && navigator.share) void navigator.share({ title: `rival: ${u.title}`, url: link() }).catch(() => undefined);
    else copy(link());
  };
  const tries = u.sections.flatMap((s) => s.items.map((it) => ({ how: itemHow(it), text: itemText(it), icon: s.emoji })))
    .filter((x): x is { how: string; text: string; icon: string } => Boolean(x.how)).slice(0, 6);
  const when = new Date(`${u.date}T12:00:00Z`);
  const month = when.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
  const day = when.toLocaleDateString("en-GB", { day: "numeric", timeZone: "UTC" });
  const changes = u.sections.reduce((n, s) => n + s.items.length, 0);
  const images = (u as { images?: { src: string; alt: string }[] }).images ?? [];

  return (
    <main className="rl-ev">
      <section className="rl-ev-hero">
        <UpdateArt u={u} size="lg" className="rl-ev-art" />
        <div className="rl-ev-shade" aria-hidden />
        <div className="rl-ev-nav"><Link to="/changelog" className="rl-round" aria-label="Back to updates"><ChevronLeft aria-hidden /></Link></div>
        <div className="rl-ev-in">
          <span className="rl-ev-date"><small>{month}</small><b>{day}</b></span>
          <h1>{u.title}</h1>
        </div>
      </section>

      <div className="rl-wrap rl-ev-body">
        <div className="rl-chips rl-ev-chips">
          {u.tags.map((t) => <span key={t} className="rl-chip">{t === "New" ? "Feature" : t}</span>)}
          {u.sections.map((s) => <a key={s.title} href={`#${slugify(s.title)}`} className="rl-chip">{s.title}</a>)}
        </div>
        <p className="rl-ev-when"><time dateTime={u.date}>{niceDate(u.date)}</time></p>
        <p className="rl-ev-where">Version {u.version} · {changes} {changes === 1 ? "change" : "changes"}</p>

        <div className="rl-ev-actions">
          <span className="rl-ev-by"><img src={AVATAR} alt="" width={28} height={28} />rival</span>
          <a href={INVITE_URL} className="rl-ev-icon" aria-label="Add rival to Discord"><CirclePlus aria-hidden /></a>
          <button type="button" className="rl-ev-icon" aria-label="Copy the link to this update" onClick={() => copy(link())}><Link2 aria-hidden /></button>
          <button type="button" className="rl-ev-icon" aria-label="Share this update" onClick={share}><Share aria-hidden /></button>
          <button type="button" className="rl-ev-icon" aria-label="More" aria-haspopup="dialog" onClick={() => setSheet(true)}><Ellipsis aria-hidden /></button>
        </div>

        <p className="rl-ev-lead">{rich(u.headline, PREFIX)}</p>

        {tries.length > 0 && (
          <section className="rl-ev-sec" aria-labelledby="ev-try">
            <h2 id="ev-try">Try it</h2>
            <ul className="rl-ev-rows">
              {tries.map((t) => {
                const cmd = t.how.replace(/\{p\}/g, PREFIX);
                const pic = iconFor(t.icon);
                return (
                  <li key={cmd} className="rl-ev-row">
                    <span className="rl-ev-thumb" style={{ "--c": tone(u.number) } as React.CSSProperties}>{pic ? <img src={pic} alt="" /> : <Terminal aria-hidden />}</span>
                    <div><b><code>{cmd}</code></b><small>{gist(t.text)}</small></div>
                    <button type="button" className="rl-ev-play" aria-label={`Copy ${cmd}`} onClick={() => copy(cmd, "Command copied")}><Copy aria-hidden /></button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="rl-ev-sec" aria-labelledby="ev-in">
          <h2 id="ev-in">What&apos;s in it</h2>
          <ul className="rl-ev-rows">
            {u.sections.map((s, i) => {
              const pic = iconFor(s.emoji);
              return (
                <li key={s.title}>
                  <a href={`#${slugify(s.title)}`} className="rl-ev-row">
                    <span className="rl-ev-thumb rl-ev-round" style={{ "--c": tone(u.number + i + 1) } as React.CSSProperties}>{pic ? <img src={pic} alt="" /> : <Sparkles aria-hidden />}</span>
                    <div><b>{s.title}</b><small>{s.items.length} {s.items.length === 1 ? "change" : "changes"}</small></div>
                    <ChevronRight aria-hidden className="rl-ev-chev" />
                  </a>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rl-ev-sec" aria-labelledby="ev-pics">
          <h2 id="ev-pics">Pictures</h2>
          <div className="rl-ev-pics" data-noswipe>
            {images.map((im) => <figure key={im.src} className="rl-ev-shot"><img src={im.src} alt={im.alt} loading="lazy" /></figure>)}
            {u.sections.map((s, i) => {
              const pic = iconFor(s.emoji);
              const first = plain(itemText(s.items[0]!));
              return (
                <a key={s.title} href={`#${slugify(s.title)}`} className="rl-ev-pic" style={{ "--c": tone(u.number + i + 1), "--d": tone(u.number * 5 + i * 3 + 2) } as React.CSSProperties}>
                  <span className="rl-ev-pic-art">{pic ? <img src={pic} alt="" /> : <Sparkles aria-hidden />}</span>
                  <b>{s.title}</b>
                  <small>{first.length > 96 ? `${first.slice(0, 94)}…` : first}</small>
                </a>
              );
            })}
          </div>
        </section>

        <section className="rl-ev-sec" aria-labelledby="ev-about">
          <h2 id="ev-about">About this update</h2>
          <ul className="rl-ev-info">
            <li><CalendarDays aria-hidden />Released {niceDate(u.date)}</li>
            <li><Tag aria-hidden />Version {u.version}</li>
            <li><Hash aria-hidden />Update {u.number}</li>
          </ul>
        </section>

        <h2 className="rl-ev-all">Everything in it</h2>
        <div className="rl-notes">
          {u.sections.map((section) => (
            <section key={section.title} className="rl-note" aria-labelledby={slugify(section.title)}>
              <h2 id={slugify(section.title)} className="scroll-mt-24">{section.title}</h2>
              <ul>
                {section.items.map((item, i) => (
                  <li key={i}>
                    <span>{rich(itemText(item), PREFIX)}</span>
                    {itemHow(item) && <code className="rl-try">{itemHow(item)!.replace(/\{p\}/g, PREFIX)}</code>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <nav aria-label="More updates" className="rl-pager">
          {older ? (
            <Link to="/changelog/$number" params={{ number: String(older.number) }}>
              <small><ArrowLeft aria-hidden /> Older</small><b>{older.title}</b>
            </Link>
          ) : <span />}
          {newer && (
            <Link to="/changelog/$number" params={{ number: String(newer.number) }}>
              <small>Newer <ArrowRight aria-hidden /></small><b>{newer.title}</b>
            </Link>
          )}
        </nav>
      </div>

      {sheet && (
        <div className="rl-ev-sheet-wrap" onClick={() => setSheet(false)}>
          <div className="rl-ev-sheet" role="dialog" aria-label={`More for ${u.title}`} onClick={(e) => e.stopPropagation()}>
            <i className="rl-ev-grab" aria-hidden />
            <div className="rl-ev-sheet-head"><UpdateArt u={u} size="sm" /><b>{u.title}</b><button type="button" className="rl-ev-icon" aria-label="Close" onClick={() => setSheet(false)}><X aria-hidden /></button></div>
            <button type="button" onClick={() => { share(); setSheet(false); }}><Share aria-hidden />Share</button>
            <button type="button" onClick={() => { copy(link()); setSheet(false); }}><Link2 aria-hidden />Copy link</button>
            <a href={INVITE_URL}><CirclePlus aria-hidden />Add rival to a server</a>
            <a href={SUPPORT_URL} target="_blank" rel="noreferrer"><Sparkles aria-hidden />Ask about it in the support server</a>
            <Link to="/changelog"><Hash aria-hidden />All updates</Link>
          </div>
        </div>
      )}
    </main>
  );
}
