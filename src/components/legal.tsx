/**
 * The Terms of Service and Privacy Policy pages (/terms, /privacy; hesis, 2026-11-26). One long page to read, like the
 * changelog: a switch between the two, the title, one line, the date, "The short version" as a card, then each section,
 * with the reading pill (TocPill) for "On this page". The words are in src/data/legal.ts. lg-* styles at the end of
 * styles.css.
 */
import { Fragment, useMemo, type ReactNode } from "react";
import { TocPill } from "@/components/g";
import { niceDate } from "@/lib/changelog";
import { SUPPORT_URL } from "@/lib/site";
import { UPDATED, type LegalBlock, type LegalDoc } from "@/data/legal";

/** **bold**, `code` and [words](link); everything else as written. */
function inline(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <b key={i}>{part.slice(2, -2)}</b>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={i} className="g-code">{part.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      const outside = /^https?:\/\//.test(link[2]!);
      return <a key={i} href={link[2]} {...(outside ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{link[1]}</a>;
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function Block({ b }: { b: LegalBlock }) {
  if (b.t === "h") return <h3 className="lg-h3">{inline(b.v)}</h3>;
  if (b.t === "ul") return <ul className="lg-list">{b.v.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>;
  return <p className="lg-p">{inline(b.v)}</p>;
}

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const sections = useMemo(() => doc.sections.map((s) => ({ id: s.id, title: s.title })), [doc]);
  return (
    <main className="lg">
      <div className="lg-row">
        <article className="lg-doc">
          <header className="lg-top">
            <nav className="lg-switch" aria-label="Legal pages">
              <a href="/terms" aria-current={doc.slug === "terms" ? "page" : undefined}>Terms of Service</a>
              <a href="/privacy" aria-current={doc.slug === "privacy" ? "page" : undefined}>Privacy Policy</a>
            </nav>
            <h1>{doc.title}</h1>
            <p className="lg-lead">{doc.lead}</p>
            <p className="lg-date">Last updated <time dateTime={UPDATED}>{niceDate(UPDATED)}</time></p>
          </header>

          <section className="lg-short" aria-labelledby="lg-short">
            <h2 id="lg-short">The short version</h2>
            <ul>{doc.short.map((line, i) => <li key={i}>{inline(line)}</li>)}</ul>
            <p>The full {doc.slug === "terms" ? "terms" : "policy"} below is what counts.</p>
          </section>

          {doc.sections.map((s, n) => (
            <section key={s.id} className="lg-sec" aria-labelledby={s.id}>
              <h2 id={s.id} className="lg-h2"><span className="lg-n">{n + 1}</span>{s.title}</h2>
              {s.body.map((b, i) => <Block key={i} b={b} />)}
            </section>
          ))}

          <footer className="lg-foot">
            <p>Questions? Ask in the <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">support server</a>.</p>
            <p>
              {doc.slug === "terms" ? <a href="/privacy">Privacy Policy</a> : <a href="/terms">Terms of Service</a>}
              <span aria-hidden> · </span>
              <a href="/docs/refunds">Refund policy</a>
            </p>
          </footer>
        </article>
        <TocPill key={doc.slug} sections={sections} side />
      </div>
    </main>
  );
}
