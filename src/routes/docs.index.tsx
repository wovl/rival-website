import { createFileRoute, Link } from "@tanstack/react-router";
import { FileText, Info } from "lucide-react";
import { DOC_ICONS } from "@/data/doc-icons";
import { DOCS, DOC_GROUPS } from "@/data/docs";
import { SupportQr } from "@/components/support-qr";

export const Route = createFileRoute("/docs/")({
  head: () => ({ meta: [
    { title: "Documentation — rival" },
    { name: "description", content: "Guides to setting up rival and everything it does." },
    { property: "og:title", content: "Documentation — rival" },
    { property: "og:description", content: "Guides to setting up rival and everything it does." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: DocsHome,
});

/**
 * The docs home, after bleed's (2026-11-27): a small label, the title and a line, the note on slash commands, then every
 * group as a heading over one card per page (its icon, name and line). The search is in the top bar.
 */
function DocsHome() {
  const groups = DOC_GROUPS.filter((g) => DOCS.some((d) => d.group === g));
  return (
    <article className="dx-article">
      <div className="tcat-head">
        <div>
          <div className="dx-eyebrow">Overview</div>
          <h1 className="dx-h1">Documentation</h1>
          <p className="dx-lead">Learn how to set up rival in your server, and everything it does, from your first command to the dashboard.</p>
        </div>
      </div>
      <div className="mt-8 dx-callout"><Info /><p>New here? Start with <Link to="/docs/$slug" params={{ slug: DOCS[0]!.slug }} className="dx-link">{DOCS[0]!.title}</Link>. Stuck? Ask the team on the <Link to="/support" className="dx-link">support forum</Link>.</p></div>
      <SupportQr className="sq-docs" />
      {groups.map((g) => (
        <section key={g} aria-label={g}>
          <h2 className="dx-h2">{g}</h2>
          <div className="dk-guides">
            {DOCS.filter((d) => d.group === g).map((d) => {
              const Icon = DOC_ICONS[d.slug] ?? FileText;
              return (
                <Link key={d.slug} to="/docs/$slug" params={{ slug: d.slug }} className="dk-guide">
                  <Icon aria-hidden /><b>{d.title}</b><p>{d.blurb}</p>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </article>
  );
}
