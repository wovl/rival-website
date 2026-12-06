import { createFileRoute, Link, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { subdomainHome } from "@/lib/docs-host.functions";
import { BookOpen, CheckCircle2, CircleDot, Inbox, MessageCircleQuestion, Plus, User } from "lucide-react";
import { DxShell, SideTop } from "@/components/dx";
import { CATEGORY_META } from "@/components/support-ui";
import { SUPPORT_CATEGORIES } from "@/lib/support.functions";

export const Route = createFileRoute("/support")({
  // rival.cx/support… → support.rival.cx/support… once that subdomain serves the site.
  beforeLoad: async ({ location }) => {
    const to = await subdomainHome("support", location.href);
    if (to) throw redirect({ href: to });
  },
  head: () => ({ meta: [
    { title: "Support — rival" },
    { name: "description", content: "Ask questions, report bugs and get help with rival from the team and community." },
    { property: "og:title", content: "rival support" },
    { property: "og:description", content: "Ask questions, report bugs and get help with rival." },
  ] }),
  component: SupportLayout,
});

const FILTERS = [
  { id: "all", label: "All questions", icon: Inbox },
  { id: "open", label: "Unanswered", icon: CircleDot },
  { id: "answered", label: "Answered", icon: CheckCircle2 },
  { id: "mine", label: "My questions", icon: User },
] as const;

function SupportSide({ close }: { close: () => void }) {
  const { pathname, search } = useRouterState({ select: (s) => ({ pathname: s.location.pathname, search: s.location.search }) });
  const onList = pathname === "/support" || pathname === "/support/";
  const filter = search.filter === "open" || search.filter === "answered" || search.filter === "mine" ? search.filter : "all";
  const category = SUPPORT_CATEGORIES.find((c) => c.id === search.category)?.id ?? "all";
  return (
    <nav className="dx-side" aria-label="Support">
      <SideTop kind="support" close={close} />
      <Link to="/support/new" onClick={close} className="dx-btn dx-btn-primary mt-4 !h-11 w-full"><Plus /> Ask a question</Link>
      <div className="dx-side-title">Browse</div>
      {FILTERS.map((f) => (
        <Link key={f.id} to="/support" search={{ filter: f.id === "all" ? undefined : f.id, category: onList && category !== "all" ? category : undefined }} onClick={close} className="dx-side-link" data-on={(onList && filter === f.id) || undefined}>
          <f.icon className="size-[18px]" /> {f.label}
        </Link>
      ))}
      <div className="dx-side-title">Categories</div>
      <Link to="/support" search={{ filter: onList && filter !== "all" ? filter : undefined }} onClick={close} className="dx-side-link" data-on={(onList && category === "all") || undefined}>Everything</Link>
      {SUPPORT_CATEGORIES.map((c) => {
        const Icon = CATEGORY_META[c.id].icon;
        return (
          <Link key={c.id} to="/support" search={{ category: c.id, filter: onList && filter !== "all" ? filter : undefined }} onClick={close} className="dx-side-link" data-on={(onList && category === c.id) || undefined}>
            <Icon className="size-[18px]" /> {c.label}
          </Link>
        );
      })}
      <div className="dx-side-title">Self-help</div>
      <Link to="/docs" onClick={close} className="dx-side-link"><BookOpen className="size-[18px]" /> Documentation</Link>
      <Link to="/docs/answers" onClick={close} className="dx-side-link"><MessageCircleQuestion className="size-[18px]" /> Community answers</Link>
    </nav>
  );
}

function SupportLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const page = pathname.startsWith("/support/new") ? "Ask a question" : /^\/support\/[0-9a-f-]{36}/.test(pathname) ? "Question" : undefined;
  return (
    <DxShell kind="support" crumbs={{ section: "Support", ...(page ? { page } : {}) }} side={(close) => <SupportSide close={close} />}>
      <Outlet />
    </DxShell>
  );
}
