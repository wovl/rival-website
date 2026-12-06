import { createFileRoute, Link, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { subdomainHome } from "@/lib/docs-host.functions";
import { FileText, History, LayoutDashboard, LifeBuoy, MessagesSquare } from "lucide-react";
import { useEffect, useRef } from "react";
import { DOCS, DOC_GROUPS } from "@/data/docs";
import { MAIN_SITE } from "@/components/dx";
import { DocsShell } from "@/components/docs-shell";
import { DOC_ICONS } from "@/data/doc-icons";

export const Route = createFileRoute("/docs")({
  // rival.cx/docs… → docs.rival.cx/docs… once that subdomain serves the site.
  beforeLoad: async ({ location }) => {
    const to = await subdomainHome("docs", location.href);
    if (to) throw redirect({ href: to });
  },
  component: DocsLayout,
});

function useSlug() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return pathname.split("/")[2] ?? "";
}

/**
 * The docs menu, laid out after bleed's (hesis, 2026-11-27): every group as a white heading with its pages under it, each
 * page a row with its icon, the open one a soft pill; then the ways out (community answers, changelog, support forum,
 * dashboard). The search lives in the top bar (DocsShell). Pages and words are rival's.
 */
function DocsSide({ close }: { close: () => void }) {
  const slug = useSlug();
  const nav = useRef<HTMLElement>(null);
  // In the desktop column, bring the open page's row into view (its own box only, never the page).
  useEffect(() => {
    const box = nav.current?.closest(".dk-aside") as HTMLElement | null;
    const row = nav.current?.querySelector<HTMLElement>("[data-on]");
    if (!box || !row) return;
    const top = row.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 60) box.scrollTop = Math.max(0, top - box.clientHeight / 3);
  }, [slug]);
  return (
    <nav ref={nav} className="dk-side" aria-label="Documentation">
      {DOC_GROUPS.map((g) => {
        const pages = DOCS.filter((d) => d.group === g);
        if (!pages.length) return null;
        return (
          <div key={g} className="dk-side-group">
            <p className="dk-side-title">{g}</p>
            {pages.map((d) => {
              const Icon = DOC_ICONS[d.slug] ?? FileText;
              const on = d.slug === slug;
              return (
                <Link key={d.slug} to="/docs/$slug" params={{ slug: d.slug }} onClick={close} className="dk-side-row" data-on={on || undefined} aria-current={on ? "page" : undefined}>
                  <Icon aria-hidden /><span>{d.title}</span>
                </Link>
              );
            })}
          </div>
        );
      })}
      <div className="dk-side-group">
        <p className="dk-side-title">More</p>
        <Link to="/docs/$slug" params={{ slug: "answers" }} onClick={close} className="dk-side-row" data-on={slug === "answers" || undefined}><MessagesSquare aria-hidden /><span>Community answers</span></Link>
        <a href={`${MAIN_SITE}/changelog`} className="dk-side-row"><History aria-hidden /><span>Changelog</span></a>
        <Link to="/support" onClick={close} className="dk-side-row"><LifeBuoy aria-hidden /><span>Support forum</span></Link>
        <a href={`${MAIN_SITE}/dashboard`} className="dk-side-row"><LayoutDashboard aria-hidden /><span>Dashboard</span></a>
      </div>
    </nav>
  );
}

function DocsLayout() {
  const slug = useSlug();
  const current = DOCS.find((d) => d.slug === slug);
  const crumbs = slug === "answers" ? { section: "More", page: "Community answers" } : current ? { section: current.group, page: current.title } : { section: "Overview", page: "Documentation" };
  return (
    <DocsShell crumbs={crumbs} side={(close) => <DocsSide close={close} />}>
      <Outlet />
    </DocsShell>
  );
}
