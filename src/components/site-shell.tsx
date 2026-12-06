import { PREMIUM_ON, shown } from "@/lib/premium-switch";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";

import { Activity, ArrowUp, ArrowUpRight, ChartNoAxesColumn, Circle, CirclePlus, Compass, Gem, Home, LayoutDashboard, Library, Megaphone, PenLine, Play, Plus, Scale, Search, Settings, Trophy, type LucideIcon } from "lucide-react";
import { LATEST } from "@/lib/changelog";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { INVITE_URL, SUPPORT_URL } from "@/lib/site";
import { useSiteMenu } from "@/lib/site-menu";
import { botState, healthQuery } from "@/lib/health";
import { DiscordIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

const SHEET_MAIN_ALL = [
  { to: "/commands", label: "Commands" },
  { to: "/premium", label: "Premium" },
  { to: "/discover", label: "Discover" },
  { to: "/docs", label: "Docs" },
  { to: "/embed", label: "Embeds" },
  { to: "/changelog", label: "Updates" },
  { to: "/status", label: "Status" },
] as const;

/** The menu's rows: home first, then every page, with the comparison and the live stats among them. */
const MENU_PAGES_ALL = [
  { to: "/", label: "Home" },
  { to: "/commands", label: "Commands" },
  { to: "/premium", label: "Premium" },
  { to: "/compare", label: "Compare" },
  { to: "/docs", label: "Docs" },
  { to: "/discover", label: "Discover" },
  { to: "/embed", label: "Embeds" },
  { to: "/changelog", label: "Updates" },
  { to: "/leaderboards", label: "Leaderboards" },
  { to: "/status", label: "Status" },
  { to: "/stats", label: "Live stats" },
] as const;
const SHEET_MAIN = shown(SHEET_MAIN_ALL);
const MENU_PAGES = shown(MENU_PAGES_ALL);

/** The site's name as it is written everywhere: rival (rival until 2026-12-04, when hesis renamed it). */
export function SiteName() {
  return <>rival</>;
}

/** rival's picture (the one hesis sent on 2026-12-04), small. */
export const AVATAR = "/images/brand/rival-avatar-256.webp?v=1";

/** The highest update number this browser has opened the updates list for (localStorage rival:updates-seen). */
const SEEN_KEY = "rival:updates-seen";
export function readSeen() {
  try { return Number(localStorage.getItem(SEEN_KEY)) || 0; } catch { return 0; }
}
export function markSeen(n: number) {
  try { if (n > readSeen()) localStorage.setItem(SEEN_KEY, String(n)); } catch { /* storage off */ }
  window.dispatchEvent(new Event("rival:seen"));
}
/** Whether there is an update newer than the last one this browser saw. False until the page has mounted. */
export function useUnread() {
  const [unread, setUnread] = useState(false);
  useEffect(() => {
    const check = () => setUnread(Boolean(LATEST) && LATEST!.number > readSeen());
    check();
    window.addEventListener("rival:seen", check);
    window.addEventListener("storage", check);
    return () => { window.removeEventListener("rival:seen", check); window.removeEventListener("storage", check); };
  }, []);
  return unread;
}

const DRAWER_ICONS: Record<string, LucideIcon> = {
  "/": Home, "/commands": Search, "/docs": Library, "/changelog": Megaphone, "/discover": Compass, "/embed": PenLine,
  "/leaderboards": Trophy, "/compare": Scale, "/status": Activity, "/stats": ChartNoAxesColumn, "/premium": Gem,
};
const DRAWER_LABEL: Record<string, string> = { "/changelog": "Updates" };

/**
 * The menu since 2026-12-04: a drawer that slides in from the left when rival's picture at the top left is pressed
 * (the arrangement of the recording hesis sent: the picture and name at the top, an "add" row under it, then one row
 * per page with its icon, a dot on Updates while there is one you haven't seen). One copy serves the whole site (it
 * is rendered by SwipeNav). It replaces the card that dropped from the top, and the colour that flooded the screen
 * when a page was picked.
 */
export function MenuWall({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const live = useRef(onClose);
  live.current = onClose;
  const { data: health, isFetched } = useQuery(healthQuery);
  const bot = botState(health, isFetched);
  const unread = useUnread();
  const tab = open ? 0 : -1;
  const first = useRef<HTMLAnchorElement>(null);
  // Escape closes, the page under it doesn't scroll, and the first row takes the focus.
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") live.current(); };
    window.addEventListener("keydown", key);
    const focus = window.setTimeout(() => first.current?.focus({ preventScroll: true }), 80);
    return () => { html.style.overflow = before; window.removeEventListener("keydown", key); window.clearTimeout(focus); };
  }, [open]);
  // A page was picked: the drawer closes as the page changes.
  useEffect(() => { live.current(); }, [pathname]);
  return (
    <div className="rl-drawer" data-open={open || undefined} aria-hidden={!open} inert={!open || undefined}>
      <button type="button" className="rl-drawer-scrim" aria-label="Close the menu" tabIndex={-1} onClick={onClose} />
      <div className="rl-drawer-card" role="dialog" aria-modal="true" aria-label="Menu" data-noswipe>
        <Link ref={first} to="/" tabIndex={tab} className="rl-drawer-me" onClick={onClose}>
          <img src={AVATAR} alt="" width={96} height={96} />
          <div>
            <b>rival</b>
            <span><i data-state={bot.state} />{bot.state === "up" ? `Online${bot.ping !== null ? ` · ${bot.ping}ms` : ""}` : bot.state === "down" ? "Not answering right now" : "Checking"}</span>
          </div>
        </Link>
        <a href={INVITE_URL} tabIndex={tab} className="rl-drawer-add">
          <span><Plus aria-hidden /></span>
          <div><b>Add to Discord</b><small>Put rival in your server</small></div>
        </a>
        <div className="rl-drawer-rule" />
        <nav aria-label="Pages" id="site-menu">
          {MENU_PAGES.filter((item) => item.to !== "/").map((item) => {
            const on = pathname === item.to || pathname.startsWith(`${item.to}/`);
            const Icon = DRAWER_ICONS[item.to] ?? Circle;
            return (
              <Link key={item.to} to={item.to} tabIndex={tab} className="rl-drawer-row" data-on={on || undefined} aria-current={on ? "page" : undefined} onClick={onClose}>
                <Icon aria-hidden />{DRAWER_LABEL[item.to] ?? item.label}
                {item.to === "/changelog" && unread && <i className="rl-dot" aria-label="New" />}
              </Link>
            );
          })}
          <Link to="/dashboard" tabIndex={tab} className="rl-drawer-row" onClick={onClose}><Settings aria-hidden />Dashboard</Link>
        </nav>
        <div className="rl-drawer-rule" />
        <a href={SUPPORT_URL} target="_blank" rel="noreferrer" tabIndex={tab} className="rl-drawer-row"><DiscordIcon aria-hidden className="size-[22px]" />Support server<ArrowUpRight aria-hidden className="rl-out" /></a>
      </div>
    </div>
  );
}

/** What the bar calls each page; the homepage carries the name. */
const TITLES: [string, string][] = [
  ["/commands", "Commands"], ["/changelog", "Updates"], ["/discover", "Discover"], ["/embed", "Embeds"], ["/leaderboards", "Leaderboards"],
  ["/status", "Status"], ["/stats", "Live stats"], ["/dashboard", "Your servers"], ["/compare", "Compare"], ["/premium", "Premium"], ["/terms", "Terms"], ["/privacy", "Privacy"], ["/studio", "Studio"],
];

/**
 * The top of every public page since 2026-12-04: rival's picture (it opens the drawer), the page's name in heavy
 * letters, and Dashboard as a white pill. Wide screens also get the main pages as pill tabs and "Add to Discord".
 * It stays at the top as the page scrolls. The pages that are one list with a back button (Updates) bring their own.
 */
export function Header() {
  const [open, setOpen] = useSiteMenu();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const title = pathname === "/" ? "rival" : TITLES.find(([to]) => pathname === to || pathname.startsWith(`${to}/`))?.[1] ?? "rival";
  // Over the homepage's header the bar is clear and its title hidden; it turns to glass, title and all, once you scroll
  // past it (the way an app's header does).
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 220);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [pathname]);
  // The Updates pages bring their own bar. This comes after the hooks: the bar stays mounted while the page under it
  // changes, and a component may not run fewer hooks on one page than on another.
  if (pathname.startsWith("/changelog")) return null;
  return (
    <header className="rl-top" data-home={pathname === "/" || undefined} data-scrolled={scrolled || undefined}>
      <button type="button" className="rl-top-me" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="site-menu">
        <img src={AVATAR} alt="" width={68} height={68} draggable={false} />
      </button>
      <Link to="/" className="rl-top-title" aria-label="rival home">{title}</Link>
      <nav aria-label="Main pages" className="rl-top-nav">
        {SHEET_MAIN.slice(0, 6).map((item) =>
          <Link key={item.to} to={item.to} className="rl-chip" data-on={pathname.startsWith(item.to) || undefined}>{DRAWER_LABEL[item.to] ?? item.label}</Link>)}
      </nav>
      <div className="rl-top-end">
        <a href={INVITE_URL} className="rl-btn rl-btn-sm rl-btn-ghost rl-top-add">Add to Discord</a>
        <Link to="/dashboard" className="rl-btn rl-btn-sm">Dashboard</Link>
      </div>
    </header>
  );
}

/**
 * rival's own tab icons, drawn for this bar: an outline, filled in when it is the page you are on (the way a phone's
 * tab bar shows where you are). Not lucide's, so the filled state can be a real fill.
 */
/** rival's own tab drawings: an outline, filled in where you are. Shared with the dashboard's bottom bar (dashboard/shell.tsx). */
export function TabIcon({ kind, on }: { kind: "home" | "search" | "docs" | "updates" | "dashboard" | "spark" | "hash" | "people"; on: boolean }) {
  const p = { width: 26, height: 26, viewBox: "0 0 24 24", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: on ? 2.2 : 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const f = on ? "currentColor" : "none";
  switch (kind) {
    case "home": return <svg {...p}><path d="M4 10.4 12 4l8 6.4V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5h-6v5.5H5.5A1.5 1.5 0 0 1 4 19z" fill={f} /></svg>;
    case "search": return <svg {...p}><circle cx="10.75" cy="10.75" r="6.25" /><path d="m15.5 15.5 4.75 4.75" /></svg>;
    case "docs": return <svg {...p}><path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H18v14H6.5A1.5 1.5 0 0 0 5 19.5z" fill={f} /><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H18v-3" /></svg>;
    case "updates": return <svg {...p}><path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15z" fill={f} /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></svg>;
    case "dashboard": return <svg {...p}><rect x="4" y="4" width="7" height="7" rx="2" fill={f} /><rect x="13" y="4" width="7" height="7" rx="2" fill={f} /><rect x="4" y="13" width="7" height="7" rx="2" fill={f} /><rect x="13" y="13" width="7" height="7" rx="2" fill={f} /></svg>;
    case "spark": return <svg {...p}><path d="M11 4.500 12.900 10.100 18.500 12 12.900 13.900 11 19.500 9.100 13.900 3.500 12 9.100 10.100z" fill={f} /><path d="M18.500 3.500v3.500M16.750 5.250h3.500" /></svg>;
    case "hash": return <svg {...p} strokeWidth={on ? 2.6 : 1.9}><path d="M9.750 4 7.750 20M16.250 4l-2 16M4.750 9.250h15.500M3.750 14.750h15.500" /></svg>;
    case "people": return <svg {...p}><circle cx="9" cy="8.250" r="3.250" fill={f} /><path d="M3.250 19.500c.350-3.300 2.650-5.250 5.750-5.250s5.400 1.950 5.750 5.250z" fill={f} /><path d="M15.750 5.300a3.250 3.250 0 0 1 0 5.900M17.500 14.600c1.800.700 2.950 2.350 3.250 4.900" /></svg>;
  }
}

/**
 * The foot of a phone, laid out like a phone browser's bottom bar (hesis, 2026-12-04, with a screenshot of Safari's:
 * "tab button on the right, in the middle you have the icons, in the left you can go back"): a round back button, a
 * pill holding the five sections as icons (where you are sits in a lighter round of its own, filled in), and a round
 * menu button that opens the drawer. Updates carries a dot while one is unseen.
 */
export function TabBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const router = useRouter();
  const unread = useUnread();
  const [open, setOpen] = useSiteMenu();
  const tabs: { to: "/" | "/commands" | "/docs" | "/changelog" | "/dashboard"; label: string; icon: "home" | "search" | "docs" | "updates" | "dashboard" }[] = [
    { to: "/", label: "Home", icon: "home" },
    { to: "/commands", label: "Commands", icon: "search" },
    { to: "/docs", label: "Docs", icon: "docs" },
    { to: "/changelog", label: "Updates", icon: "updates" },
    { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
  ];
  // Back goes back within the site; opened straight on a page (nothing to go back to), it goes home, and on the
  // homepage itself it is greyed out.
  const back = () => {
    if (typeof window !== "undefined" && window.history.length > 1 && document.referrer.startsWith(window.location.origin)) router.history.back();
    else router.navigate({ to: "/" });
  };
  return (
    <nav aria-label="Sections" className="rl-tabbar">
      <button type="button" className="rl-tabround" onClick={back} disabled={pathname === "/"} aria-label="Back">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5 8 12l7 7" /></svg>
      </button>
      <div className="rl-tabpill">
        {tabs.map(({ to, label, icon }) => {
          const on = to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);
          return (
            <Link key={to} to={to} data-on={on || undefined} aria-current={on ? "page" : undefined} aria-label={label} title={label}>
              <TabIcon kind={icon} on={on} />
              {to === "/changelog" && unread && !on && <i className="rl-dot" aria-label="New" />}
            </Link>
          );
        })}
      </div>
      <button type="button" className="rl-tabround" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="site-menu">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden fill="currentColor"><circle cx="5.5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="18.5" cy="12" r="1.9" /></svg>
      </button>
    </nav>
  );
}

const shortDate = (d: string) => {
  const t = new Date(`${d}T12:00:00Z`);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
};

/**
 * The small bar that rides on the tab bar (bottom left on wide screens): rival's newest update, the way a player
 * shows what is on. Its picture, title and number, a plus that adds rival to a server, and a play button that opens
 * the update. The line along its foot is how far down this page you have read. It goes once that update has been
 * opened (localStorage rival:mini-seen) and comes back with the next one. `onShown` tells the page to leave room.
 */
export function MiniBar({ onShown }: { onShown: (shown: boolean) => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [show, setShow] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const reading = LATEST ? pathname === `/changelog/${LATEST.number}` : false;
  useEffect(() => {
    if (!LATEST) return;
    try {
      if (reading) localStorage.setItem("rival:mini-seen", String(LATEST.number));
      setShow(!reading && localStorage.getItem("rival:mini-seen") !== String(LATEST.number));
    } catch { setShow(!reading); }
  }, [reading, pathname]);
  useEffect(() => { onShown(show); }, [show, onShown]);
  useEffect(() => {
    if (!show) return;
    let raf = 0;
    const paint = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.current?.style.setProperty("--rl-read", max > 0 ? Math.min(1, window.scrollY / max).toFixed(3) : "0");
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(paint); };
    paint();
    window.addEventListener("scroll", on, { passive: true });
    return () => { window.removeEventListener("scroll", on); if (raf) cancelAnimationFrame(raf); };
  }, [show, pathname]);
  if (!LATEST || !show) return null;
  return (
    <div ref={bar} className="rl-mini" role="complementary" aria-label="Newest update">
      <img className="rl-mini-art" src={AVATAR} alt="" width={80} height={80} />
      <Link to="/changelog/$number" params={{ number: String(LATEST.number) }} className="rl-mini-text">
        <b>{LATEST.title}</b>
        <span>Update {LATEST.number} · {shortDate(LATEST.date)}</span>
      </Link>
      <a href={INVITE_URL} className="rl-mini-btn" aria-label="Add rival to Discord"><CirclePlus aria-hidden /></a>
      <Link to="/changelog/$number" params={{ number: String(LATEST.number) }} className="rl-mini-btn" aria-label="Open this update"><Play aria-hidden fill="currentColor" /></Link>
      <span className="rl-mini-bar" aria-hidden><i /></span>
    </div>
  );
}

export function ScrollTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > 900);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <button
      type="button"
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={cn(
        // Centred at the foot of the page, bigger (hesis, 23:22 on 2026-11-25).
        "ct-up",
        show ? "ct-up-on" : "pointer-events-none",
      )}
    >
      <ArrowUp strokeWidth={2.2} />
    </button>
  );
}

/** The footer's status pill, live: what the bot itself answered a moment ago, asked again every 20 seconds. */
function LiveStatus() {
  const { data, isFetched } = useQuery(healthQuery);
  const bot = botState(data, isFetched);
  return (
    <Link to="/status" className="nx-foot-status">
      <span className={cn("size-2 rounded-full", bot.state === "up" ? "gh-live-dot bg-success" : bot.state === "down" ? "bg-destructive" : "bg-muted-foreground")} />
      {bot.state === "up" ? "rival is online" : bot.state === "down" ? "rival isn't answering" : "Checking status"}
      {bot.ping !== null && <span className="tabular-nums text-muted-foreground">{bot.ping}ms</span>}
    </Link>
  );
}

/** The foot of every public page: four lists of links, then the name, the live status and the small print. */
export function Footer() {
  const doc = (slug: string, label: string) => <Link key={slug} to="/docs/$slug" params={{ slug }}>{label}</Link>;
  return (
    <footer className="nx-foot">
      <div className="nx-foot-in">
        <div className="nx-foot-cols">
          <FooterCol title="Product">
            <Link to="/commands">Commands</Link><Link to="/dashboard">Dashboard</Link>{PREMIUM_ON && <Link to="/premium">Premium</Link>}<Link to="/compare">Compare</Link><Link to="/discover">Discover</Link><Link to="/embed">Embed builder</Link>
          </FooterCol>
          <FooterCol title="Resources">
            {doc("introduction", "Documentation")}{doc("getting-started", "Getting started")}{doc("how-bounty-works", "How rival works")}<Link to="/changelog">Updates</Link><Link to="/leaderboards">Leaderboards</Link><Link to="/status">Status</Link><Link to="/stats">Live stats</Link>
          </FooterCol>
          <FooterCol title="Guides">
            {doc("security", "Antinuke")}{doc("voicemaster", "VoiceMaster")}{doc("music", "24/7 music")}{PREMIUM_ON && doc("premium", "Premium extras")}
          </FooterCol>
          <FooterCol title="Help">
            <a href={SUPPORT_URL} target="_blank" rel="noreferrer">Support server <ArrowUpRight aria-hidden /></a><Link to="/support">Support forum</Link>
          </FooterCol>
          <FooterCol title="Legal">
            <Link to="/terms">Terms of Service</Link><Link to="/privacy">Privacy Policy</Link>{PREMIUM_ON && doc("refunds", "Refunds")}
          </FooterCol>
        </div>
        <div className="nx-foot-brand">
          <div className="nx-foot-line">
            <Link to="/" aria-label="rival home" className="nx-foot-name"><SiteName /></Link>
            <LiveStatus />
          </div>
          <p>Moderation, antinuke, tickets, music and levels for your Discord server, in one bot.</p>
          <a href={SUPPORT_URL} target="_blank" rel="noreferrer" aria-label="rival's Discord server" className="nx-foot-discord"><DiscordIcon className="size-[22px]" /></a>
        </div>
        <p className="nx-foot-small">
          © {new Date().getFullYear()} rival. All rights reserved. rival is not affiliated with, endorsed or sponsored by Discord Inc.{PREMIUM_ON && " Premium is billed through Stripe and applies to one server at a time."}
        </p>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="nx-foot-col">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{children}</h1>
      {sub && <p className="mt-3 text-muted-foreground">{sub}</p>}
    </div>
  );
}
