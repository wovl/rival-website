// Shared frame for docs.rival.cx and support.rival.cx: a header with the rival logo and wordmark,
// a breadcrumb bar with the menu button, a side menu that is always open on wide screens and a
// swipeable drawer on phones (swipe right anywhere to open, left to close), light/dark/system theme,
// the account menu and the reply-notification bell.
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell, BookOpen, CheckCheck, ChevronRight, ExternalLink, Home, LayoutDashboard, LifeBuoy, LogIn, LogOut, Menu, Monitor,
  Moon, MoreVertical, Search, Sun, X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { DiscordIcon } from "@/components/icons";
import { SUPPORT_URL } from "@/lib/site";
import { SiteName } from "@/components/site-shell";
import { loginHref } from "@/lib/docs-host.functions";
import { getSupportViewer, listNotifications, readNotifications, type SupportNotification } from "@/lib/support.functions";

export const MAIN_SITE = "https://rival.cx";

// ------------------------------------------------------------------ theme

export type ThemePick = "system" | "light" | "dark";
export function useDxTheme() {
  const [pick, setPick] = useState<ThemePick>("dark");
  const [system, setSystem] = useState<"light" | "dark">("dark");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("dx-theme");
      if (saved === "light" || saved === "dark" || saved === "system") setPick(saved);
    } catch { /* storage blocked */ }
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const on = () => setSystem(mq.matches ? "light" : "dark");
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const choose = (p: ThemePick) => {
    setPick(p);
    try { localStorage.setItem("dx-theme", p); } catch { /* storage blocked */ }
  };
  return { pick, choose, theme: pick === "system" ? system : pick };
}

export function ThemeSwitch({ pick, choose }: { pick: ThemePick; choose: (p: ThemePick) => void }) {
  const opts: [ThemePick, typeof Sun, string][] = [["system", Monitor, "System theme"], ["light", Sun, "Light theme"], ["dark", Moon, "Dark theme"]];
  return (
    <div className="dx-theme" role="group" aria-label="Theme">
      {opts.map(([id, Icon, label]) => (
        <button key={id} type="button" aria-label={label} aria-pressed={pick === id} onClick={() => choose(id)}><Icon /></button>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ swipe drawer

/**
 * Discord-style side menu on touch screens: drag right from anywhere to pull it open, drag left to push it
 * shut. The drawer follows the finger, then settles open or shut by distance and speed. Horizontal
 * scrollers (code, tables, inputs) and anything marked data-noswipe keep their own swipes.
 */
export function useSwipeDrawer(open: boolean, setOpen: (v: boolean) => void) {
  const root = useRef<HTMLDivElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    let x0 = 0, y0 = 0, t0 = 0, dx = 0, mode: "idle" | "maybe" | "drag" | "no" = "idle", width = 320;
    const wide = () => window.matchMedia("(min-width: 1024px)").matches;
    const apply = (progress: number) => {
      const p = Math.max(0, Math.min(1, progress));
      if (drawer.current) drawer.current.style.transform = `translateX(${(p - 1) * 100}%)`;
      if (scrim.current) { scrim.current.style.opacity = String(p); scrim.current.style.pointerEvents = p > 0 ? "auto" : "none"; }
    };
    const clear = () => {
      root.current?.classList.remove("dx-dragging");
      if (drawer.current) drawer.current.style.transform = "";
      if (scrim.current) { scrim.current.style.opacity = ""; scrim.current.style.pointerEvents = ""; }
    };
    const start = (e: TouchEvent) => {
      if (wide() || e.touches.length !== 1) { mode = "no"; return; }
      const target = e.target as HTMLElement | null;
      if (target?.closest("pre, table, input, textarea, select, [data-noswipe], .dx-lightbox, .overflow-x-auto")) { mode = "no"; return; }
      const t = e.touches[0]!;
      x0 = t.clientX; y0 = t.clientY; t0 = performance.now(); dx = 0; mode = "maybe";
      width = drawer.current?.offsetWidth || 320;
    };
    const move = (e: TouchEvent) => {
      if (mode === "no" || mode === "idle") return;
      const t = e.touches[0]!;
      dx = t.clientX - x0;
      const dy = t.clientY - y0;
      if (mode === "maybe") {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        // Mostly sideways, and in the direction that does something.
        if (Math.abs(dx) < Math.abs(dy) * 1.4 || (openRef.current ? dx > 0 : dx < 0)) { mode = "no"; return; }
        mode = "drag";
        root.current?.classList.add("dx-dragging");
      }
      if (e.cancelable) e.preventDefault();
      apply(openRef.current ? 1 + dx / width : dx / width);
    };
    const end = () => {
      if (mode === "drag") {
        const speed = dx / Math.max(1, performance.now() - t0); // px per ms
        const progress = openRef.current ? 1 + dx / width : dx / width;
        const next = Math.abs(speed) > 0.45 ? speed > 0 : progress > 0.4;
        root.current?.classList.remove("dx-dragging");
        // Let the CSS transition carry it from where the finger left it.
        requestAnimationFrame(() => { clear(); setOpen(next); });
      }
      mode = "idle";
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", end);
    window.addEventListener("touchcancel", end);
    return () => {
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
      window.removeEventListener("touchcancel", end);
    };
  }, [setOpen]);

  return { root, drawer, scrim };
}

// ------------------------------------------------------------------ popovers

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  return { open, setOpen, ref };
}

export const viewerQuery = { queryKey: ["support", "viewer"], queryFn: () => getSupportViewer(), staleTime: 20_000, refetchInterval: 30_000, refetchOnWindowFocus: true } as const;

const ago = (iso: string) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24); if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};
export { ago };

function NotifText({ n }: { n: SupportNotification }) {
  if (n.kind === "reply") return <><b className="text-[var(--dx-text)]">{n.actor_name}</b> replied to <b className="text-[var(--dx-text)]">{n.thread_title}</b></>;
  return <><b className="text-[var(--dx-text)]">{n.actor_name}</b> {n.excerpt} · <b className="text-[var(--dx-text)]">{n.thread_title}</b></>;
}

/** The bell: unread count from the viewer poll, the list when opened, click to jump to the reply. */
function NotificationBell() {
  const { data: viewer } = useQuery(viewerQuery);
  const pop = usePopover();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: items, isLoading } = useQuery({ queryKey: ["support", "notifications"], queryFn: () => listNotifications(), enabled: pop.open && Boolean(viewer) });
  useEffect(() => { if (pop.open) void qc.invalidateQueries({ queryKey: ["support", "notifications"] }); }, [pop.open, qc]);
  if (!viewer) return null;
  const go = async (n: SupportNotification) => {
    pop.setOpen(false);
    await readNotifications({ data: { ids: [n.id] } }).catch(() => undefined);
    void qc.invalidateQueries({ queryKey: ["support"] });
    void navigate({ to: "/support/$id", params: { id: n.thread_id }, hash: n.reply_id ? `reply-${n.reply_id}` : "" });
  };
  const readAll = async () => {
    await readNotifications({ data: {} }).catch(() => undefined);
    void qc.invalidateQueries({ queryKey: ["support"] });
  };
  return (
    <div ref={pop.ref} className="relative">
      <button type="button" className="dx-icon-btn" aria-label={viewer.unread ? `Notifications, ${viewer.unread} unread` : "Notifications"} aria-expanded={pop.open} onClick={() => pop.setOpen(!pop.open)}>
        <Bell />
        {viewer.unread > 0 && <span key={viewer.unread} className="dx-badge">{viewer.unread > 99 ? "99+" : viewer.unread}</span>}
      </button>
      {pop.open && (
        <div className="dx-pop !w-[min(92vw,380px)]" role="dialog" aria-label="Notifications">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-[15px] font-bold text-[var(--dx-text)]">Notifications</span>
            {viewer.unread > 0 && <button type="button" className="dx-btn dx-btn-ghost !h-8 !px-2.5 !text-[13px]" onClick={readAll}><CheckCheck /> Mark all read</button>}
          </div>
          <div className="max-h-[60svh] overflow-y-auto">
            {isLoading ? [0, 1, 2].map((i) => <div key={i} className="dx-skel mx-4 mb-3 h-14" />)
              : items?.length ? items.map((n, i) => (
                <button key={n.id} type="button" className="dx-notif dx-in" style={{ "--i": i } as React.CSSProperties} data-unread={!n.read_at || undefined} onClick={() => go(n)}>
                  {n.actor_avatar ? <img src={n.actor_avatar} alt="" /> : <span className="dx-avatar grid place-items-center"><LifeBuoy className="size-4" /></span>}
                  <span className="min-w-0 flex-1 text-[14px] leading-snug text-[var(--dx-body)]">
                    <NotifText n={n} />
                    {n.kind === "reply" && n.excerpt && <span className="mt-1 block truncate text-[var(--dx-mute)]">“{n.excerpt}”</span>}
                    <span className="mt-1 block text-[12px] text-[var(--dx-mute)]">{ago(n.created_at)}</span>
                  </span>
                </button>
              )) : (
                <div className="px-6 pt-4 pb-8 text-center text-[14.5px] text-[var(--dx-mute)]">
                  <Bell className="mx-auto mb-3 size-7 opacity-60" />
                  You'll see replies to your questions here.
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}

function AccountMenu({ kind, pick, choose }: { kind: "docs" | "support"; pick: ThemePick; choose: (p: ThemePick) => void }) {
  const pop = usePopover();
  const { data: viewer } = useQuery(viewerQuery);
  const path = useRouterState({ select: (s) => s.location.href });
  return (
    <div ref={pop.ref} className="relative">
      <button type="button" className="dx-icon-btn" aria-label="More" aria-expanded={pop.open} onClick={() => pop.setOpen(!pop.open)}><MoreVertical /></button>
      {pop.open && (
        <div className="dx-pop" role="menu">
          {viewer ? (
            <div className="flex items-center gap-3 border-b border-[var(--dx-line)] px-4 py-3">
              {viewer.avatar ? <img src={viewer.avatar} alt="" className="dx-avatar" /> : <span className="dx-avatar" />}
              <div className="min-w-0">
                <div className="truncate text-[15px] font-bold text-[var(--dx-text)]">{viewer.name}</div>
                <div className="text-[12.5px] text-[var(--dx-mute)]">{viewer.staff ? "rival staff" : "Signed in with Discord"}</div>
              </div>
            </div>
          ) : (
            <a href="#" onClick={(e) => { e.preventDefault(); window.location.href = loginHref(path); }}><LogIn /> Log in with Discord</a>
          )}
          <div className="flex items-center justify-between gap-4 border-b border-[var(--dx-line)] px-4 py-2.5 sm:hidden">
            <span className="text-[14px] text-[var(--dx-mute)]">Theme</span>
            <ThemeSwitch pick={pick} choose={choose} />
          </div>
          {kind === "docs"
            ? <Link to="/support" onClick={() => pop.setOpen(false)}><LifeBuoy /> Support forum</Link>
            : <Link to="/docs" onClick={() => pop.setOpen(false)}><BookOpen /> Documentation</Link>}
          {viewer && <Link to="/support" search={{ filter: "mine" }} onClick={() => pop.setOpen(false)}><CheckCheck /> My questions</Link>}
          <a href={`${MAIN_SITE}/dashboard`}><LayoutDashboard /> Dashboard</a>
          <a href={MAIN_SITE}><Home /> rival.cx</a>
          <a href={SUPPORT_URL} target="_blank" rel="noreferrer"><DiscordIcon className="size-[18px]" /> Support server <ExternalLink className="ml-auto !size-3.5 opacity-60" /></a>
          {viewer && (
            <form method="post" action={`/api/public/auth/logout?next=${encodeURIComponent(typeof window !== "undefined" ? window.location.href : "/")}`} className="border-t border-[var(--dx-line)]">
              <button type="submit" className="dx-pop-item !text-[var(--dx-bad)]"><LogOut /> Log out</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ the shell

export function DxShell({ kind, crumbs, side, onSearch, children }: {
  kind: "docs" | "support";
  crumbs: { section: string; page?: string };
  /** The side menu; `close` shuts the drawer on phones (call it when a link is picked). */
  side: (close: () => void) => ReactNode;
  onSearch?: () => void;
  children: ReactNode;
}) {
  const { pick, choose, theme } = useDxTheme();
  const [menu, setMenu] = useState(false);
  const setMenuStable = useCallback((v: boolean) => setMenu(v), []);
  const { root, drawer, scrim } = useSwipeDrawer(menu, setMenuStable);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => setMenu(false), [pathname]);
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [menu]);
  const close = () => setMenu(false);
  const home = kind === "docs" ? "/docs" : "/support";

  return (
    <div ref={root} className="dx" data-theme={theme}>
      <header className="dx-head">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-6">
          <div className="dx-head-row">
            <Link to={home} className="dx-wordmark dx-press" aria-label={kind === "docs" ? "rival docs" : "rival support"}>
              <span className="dx-wordmark-name"><SiteName /></span>
              <span className="dx-wordmark-kind">{kind === "docs" ? "docs" : "support"}</span>
            </Link>
            <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Sections">
              <Link to="/docs" className="dx-btn dx-btn-ghost" activeProps={{ className: "!text-[var(--dx-text)]" }}><BookOpen /> Docs</Link>
              <Link to="/support" className="dx-btn dx-btn-ghost" activeProps={{ className: "!text-[var(--dx-text)]" }}><LifeBuoy /> Support</Link>
            </nav>
            <div className="ml-auto flex items-center gap-0.5">
              <div className="mr-1 hidden sm:block"><ThemeSwitch pick={pick} choose={choose} /></div>
              {onSearch && <button type="button" className="dx-icon-btn dx-wide-only" aria-label="Search" onClick={onSearch}><Search /></button>}
              {/* The way back to the site and to the Discord server, always in the bar. */}
              <a className="dx-icon-btn dx-head-icon" href={MAIN_SITE} aria-label="rival.cx home"><Home /></a>
              <a className="dx-icon-btn dx-head-icon" href={SUPPORT_URL} target="_blank" rel="noreferrer" aria-label="rival's Discord server"><DiscordIcon className="size-[25px]" /></a>
              {/* The forum needs your replies and your account at hand; the docs keep the bar to three buttons on a phone. */}
              <div className={kind === "docs" ? "hidden items-center gap-0.5 sm:flex" : "flex items-center gap-0.5"}>
                <NotificationBell />
                <AccountMenu kind={kind} pick={pick} choose={choose} />
              </div>
              <button type="button" className="dx-icon-btn dx-head-icon lg:hidden" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
            </div>
          </div>
        </div>
      </header>

      <div ref={scrim} className="dx-scrim lg:hidden" data-open={menu || undefined} onClick={close} aria-hidden />
      <aside ref={drawer} className="dx-drawer lg:hidden" data-open={menu || undefined} aria-hidden={!menu} inert={!menu} aria-label="Menu">
        {side(close)}
      </aside>

      <div className="mx-auto flex max-w-[1440px] gap-10 px-4 sm:px-6 lg:pl-0">
        <aside className="dx-aside hidden lg:block" aria-label="Menu">{side(() => undefined)}</aside>
        <main key={pathname} className="dx-main dx-page">
          {/* Where you are, in small type above the page's heading (the section, then the page). */}
          {crumbs.page && <p className="dx-trail"><span>{crumbs.section}</span><ChevronRight aria-hidden /><b>{crumbs.page}</b></p>}
          {children}
        </main>
      </div>
    </div>
  );
}

/** The switcher and quick links at the top of both side menus (like Discord's Home ⌄ and portal links). */
export function SideTop({ kind, close }: { kind: "docs" | "support"; close: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="relative">
        <button type="button" className="dx-switch dx-press" aria-expanded={open} onClick={() => setOpen(!open)}>
          {kind === "docs" ? "Documentation" : "Support"}
          <ChevronRight className={`size-5 text-[var(--dx-mute)] transition-transform duration-200 ${open ? "-rotate-90" : "rotate-90"}`} />
        </button>
        {open && (
          <div className="dx-pop !left-0 !right-0 !min-w-0" role="menu">
            <Link to="/docs" onClick={() => { setOpen(false); close(); }}><BookOpen /> Documentation</Link>
            <Link to="/support" onClick={() => { setOpen(false); close(); }}><LifeBuoy /> Support forum</Link>
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-col gap-1">
        <a className="dx-tile-link" href={`${MAIN_SITE}/dashboard`}><i><LayoutDashboard /></i> Dashboard</a>
        <a className="dx-tile-link" href={`${MAIN_SITE}/commands`}><i><BookOpen /></i> Commands</a>
        <a className="dx-tile-link" href={SUPPORT_URL} target="_blank" rel="noreferrer"><i><DiscordIcon className="size-[18px]" /></i> Support server</a>
      </div>
    </>
  );
}
