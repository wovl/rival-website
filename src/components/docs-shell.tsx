// The docs' frame since 2026-11-27 (hesis sent a screen recording of bleed's docs: "make the docs page like this").
// What was taken is the arrangement: a plain top bar with the name on the left and a search and a ⋮ menu on the right,
// a second row with the menu button and where you are ("Group › Page"), a side menu that slides in from the left with
// each group's pages as rows with an icon and the open one as a soft pill, a search that opens over the top of the
// page, and on the pages small group labels, a large title, boxed notes, code with a copy button and folding rows. The
// pages, words, icons and colours are rival's; the support forum keeps DxShell (dx.tsx). Styles: dk-* at the end of
// styles.css, over the dx-* ones.
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronRight, CornerDownLeft, House, LayoutDashboard, LifeBuoy, Menu, MoreVertical, Search, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DiscordIcon } from "@/components/icons";
import { SUPPORT_URL } from "@/lib/site";
import { DOCS } from "@/data/docs";
import { DOC_ICONS } from "@/data/doc-icons";
import { MAIN_SITE, ThemeSwitch, useDxTheme, useSwipeDrawer } from "@/components/dx";

function useOutside(open: boolean, close: () => void) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open, close]);
  return box;
}

/** The search over the top of the page: a field, then matching pages (title, group, line) to arrow through. */
function DocsSearch({ open, close }: { open: boolean; close: () => void }) {
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (!open) return;
    setText(""); setAt(0);
    const t = setTimeout(() => input.current?.focus({ preventScroll: true }), 30);
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => { clearTimeout(t); html.style.overflow = before; };
  }, [open]);
  const q = text.trim().toLowerCase();
  const hits = useMemo(() => {
    if (!q) return DOCS.slice(0, 8);
    const words = q.split(/\s+/);
    return DOCS.map((d) => {
      const title = d.title.toLowerCase();
      const all = `${title} ${d.blurb} ${d.group}`.toLowerCase();
      if (!words.every((w) => all.includes(w))) return null;
      return { d, score: (title.startsWith(q) ? 3 : 0) + (title.includes(q) ? 2 : 0) + (d.group.toLowerCase().includes(q) ? 1 : 0) };
    }).filter((x): x is { d: (typeof DOCS)[number]; score: number } => x !== null).sort((a, b) => b.score - a.score).map((x) => x.d).slice(0, 12);
  }, [q]);
  const go = (slug: string) => { close(); void navigate({ to: "/docs/$slug", params: { slug } }); };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setAt((n) => Math.min(n + 1, hits.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((n) => Math.max(n - 1, 0)); }
    else if (e.key === "Enter" && hits[at]) { e.preventDefault(); go(hits[at]!.slug); }
  };
  if (!open) return null;
  return (
    <div className="dk-search" role="dialog" aria-modal="true" aria-label="Search the docs">
      <button type="button" className="dk-search-scrim" aria-label="Close search" tabIndex={-1} onClick={close} />
      <div className="dk-search-box">
        <label className="dk-search-field">
          <Search aria-hidden />
          <input ref={input} value={text} onChange={(e) => { setText(e.target.value); setAt(0); }} onKeyDown={keys} placeholder="Search…" aria-label="Search the docs" enterKeyHint="search" />
          <button type="button" className="dk-search-x" aria-label="Close search" onClick={close}><X aria-hidden /></button>
        </label>
        <div className="dk-search-list" role="listbox" aria-label={q ? "Results" : "Pages"}>
          {!q && <p className="dk-search-label">Pages</p>}
          {hits.map((d, i) => {
            const Icon = DOC_ICONS[d.slug] ?? Search;
            return (
              <button key={d.slug} type="button" role="option" aria-selected={i === at} className="dk-search-row" data-on={i === at || undefined}
                onMouseEnter={() => setAt(i)} onClick={() => go(d.slug)}>
                <Icon aria-hidden /><span><b>{d.title}</b><small>{d.group} · {d.blurb}</small></span>{i === at && <CornerDownLeft aria-hidden className="dk-search-enter" />}
              </button>
            );
          })}
          {q && !hits.length && (
            <p className="dk-search-none">Nothing matches “{text.trim()}”. <Link to="/support/new" search={{ title: text.trim() }} onClick={close}>Ask on the support forum</Link></p>
          )}
        </div>
      </div>
    </div>
  );
}

/** The ⋮ menu in the top bar: the ways out of the docs, and the theme. */
function MoreMenu() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const box = useOutside(open, close);
  const { pick, choose } = useDxTheme();
  return (
    <div className="dk-more" ref={box}>
      <button type="button" className="dk-icon" aria-label="More" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><MoreVertical aria-hidden /></button>
      {open && (
        <div className="dk-pop" role="menu">
          <a href={SUPPORT_URL} target="_blank" rel="noreferrer" role="menuitem" onClick={close}><DiscordIcon className="size-[17px]" /> Support server</a>
          <a href={MAIN_SITE} role="menuitem" onClick={close}><House aria-hidden /> Home</a>
          <a href={`${MAIN_SITE}/dashboard`} role="menuitem" onClick={close}><LayoutDashboard aria-hidden /> Dashboard</a>
          <Link to="/support" role="menuitem" onClick={close}><LifeBuoy aria-hidden /> Support forum</Link>
          <div className="dk-pop-theme"><span>Theme</span><ThemeSwitch pick={pick} choose={choose} /></div>
        </div>
      )}
    </div>
  );
}

export function DocsShell({ crumbs, side, children }: {
  crumbs: { section: string; page?: string };
  side: (close: () => void) => ReactNode;
  children: ReactNode;
}) {
  const { theme } = useDxTheme();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const setMenuStable = useCallback((v: boolean) => setMenu(v), []);
  const { root, drawer, scrim } = useSwipeDrawer(menu, setMenuStable);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => setMenu(false), [pathname]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setMenu(false); setSearch(true); }
      else if (e.key === "/" && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); setSearch(true); }
      else if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const close = () => setMenu(false);
  const closeSearch = useCallback(() => setSearch(false), []);
  return (
    <div ref={root} className="dx dk" data-theme={theme}>
      <header className="dk-head">
        <div className="dk-bar">
          <Link to="/docs" className="dk-brand" aria-label="rival docs"><img className="dk-brand-cat" src="/images/brand/rival-avatar-256.webp?v=1" alt="" width={360} height={360} draggable={false} /></Link>
          <button type="button" className="dk-find" onClick={() => setSearch(true)}><Search aria-hidden /><span>Search the docs</span><kbd>Ctrl K</kbd></button>
          <div className="dk-tools">
            <button type="button" className="dk-icon dk-find-icon" aria-label="Search" onClick={() => setSearch(true)}><Search aria-hidden /></button>
            <MoreMenu />
          </div>
        </div>
        <div className="dk-crumbs">
          <button type="button" className="dk-icon dk-burger" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} onClick={() => setMenu(!menu)}><Menu aria-hidden /></button>
          <nav aria-label="You are here" className="dk-trail">
            <span>{crumbs.section}</span>
            {crumbs.page && <><ChevronRight aria-hidden /><b>{crumbs.page}</b></>}
          </nav>
        </div>
      </header>

      <div ref={scrim} className="dx-scrim lg:hidden" data-open={menu || undefined} onClick={close} aria-hidden />
      <aside ref={drawer} className="dx-drawer dk-drawer lg:hidden" data-open={menu || undefined} aria-hidden={!menu} inert={!menu} aria-label="Menu">
        <div className="dk-drawer-top">
          <Link to="/docs" className="dk-brand" aria-label="rival docs" onClick={close}><img className="dk-brand-cat" src="/images/brand/rival-avatar-256.webp?v=1" alt="" width={360} height={360} draggable={false} /></Link>
          <button type="button" className="dk-icon" aria-label="Close menu" onClick={close}><X aria-hidden /></button>
        </div>
        {side(close)}
      </aside>

      <div className="dk-body">
        <aside className="dk-aside" aria-label="Menu">{side(() => undefined)}</aside>
        <main key={pathname} className="dk-main dx-page">{children}</main>
      </div>

      <DocsSearch open={search} close={closeSearch} />
    </div>
  );
}
