// The dashboard's menu (pd-* styles, the "CLEAN DASHBOARD" block at the end of styles.css). Since 16:33 on 2026-11-27
// (hesis sent four screenshots of greed's dashboard: "make the dashboard cleaner like this") it is one quiet column:
// a back button on a faint dotted strip, the server you are on (its picture, name and a chevron that opens your other
// servers), "Search settings" as a plain row, then every page with its icon under small grey group names that fold,
// the open page as a soft pill, and your account at the foot, which opens a short menu of everything else (your
// servers, appearance, changelog, docs, support, add rival, home, log out). The arrangement is greed's; the pages,
// words and colours are rival's. "My server" (the Discord layout, server-view.tsx) is its own lit button above the
// groups since 20:40 on 2026-11-27, and the strip at the top shows the server's banner when it has one.
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, Check, ChevronDown, Hash, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { INVITE_URL, SUPPORT_URL, guildBanner } from "@/lib/site";
import { cn } from "@/lib/utils";
import { appearance } from "./appearance";
import { GUILD_NAV, groupOf } from "./nav";
import { GuildIcon, userAvatar, type DashGuild, type DashUser } from "./shell";

const FOLDED = "bounty:dash-folded";

function useFolded(active: string | undefined) {
  const [folded, setFolded] = useState<string[]>([]);
  // Read after the first paint, so the server's render and the browser's first one match.
  useEffect(() => {
    try { setFolded(JSON.parse(localStorage.getItem(FOLDED) ?? "[]") as string[]); } catch { /* storage can be off */ }
  }, []);
  const toggle = (group: string) => setFolded((now) => {
    const next = now.includes(group) ? now.filter((g) => g !== group) : [...now, group];
    try { localStorage.setItem(FOLDED, JSON.stringify(next)); } catch { /* fine */ }
    return next;
  });
  // The group holding the open page is always shown.
  return { isFolded: (group: string) => group !== active && folded.includes(group), toggle };
}

/** A small menu that closes on a click outside it or Escape. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);
  return { open, setOpen, box };
}

export function PlainSidebar({ user, guild, guilds = [], tab, onPick, onFind }: {
  user: DashUser; guild: DashGuild; guilds?: DashGuild[]; tab: string; onPick?: () => void; onFind?: () => void;
}) {
  const active = groupOf(tab);
  const { isFolded, toggle } = useFolded(active);
  const servers = usePopover();
  const account = usePopover();
  const name = user.global_name ?? user.username;
  const others = guilds.filter((g) => g.id !== guild.id);
  // The server's own banner along the top of the menu (hesis, 20:39 on 2026-11-27: "make the top of the tab thing the
  // servers banner"). Discord only keeps a banner for a boosted server, so like the "My server" view it shows only then;
  // without one (or if the picture fails) the strip keeps its faint dots.
  const [bannerBroken, setBannerBroken] = useState(false);
  const boosted = (guild.boosts ?? 0) > 0 || (guild.boostTier ?? 0) > 0;
  const banner = boosted && guild.banner && !bannerBroken ? guildBanner(guild.id, guild.banner, 600) : null;

  return (
    <div className="pd">
      <div className="pd-top" data-banner={banner ? "" : undefined}>
        {banner && <img className="pd-banner" src={banner} alt="" draggable={false} onError={() => setBannerBroken(true)} />}
        <Link to="/dashboard" className="pd-back" aria-label="Back to your servers" title="Your servers"><ArrowLeft aria-hidden /></Link>
      </div>

      <div className="pd-server-wrap" ref={servers.box}>
        <button type="button" className="pd-server" aria-haspopup="menu" aria-expanded={servers.open} onClick={() => servers.setOpen(!servers.open)}>
          <GuildIcon g={guild} size={128} className="pd-server-icon" />
          <b className="pd-server-name">{guild.name}</b>
          <ChevronDown aria-hidden className={cn("pd-chev", servers.open && "rotate-180")} />
        </button>
        {servers.open && (
          <div className="pd-pop pd-pop-down" role="menu">
            <p className="pd-pop-label">Switch server</p>
            <span className="pd-pop-row pd-pop-on" role="menuitem" aria-current="true">
              <GuildIcon g={guild} size={64} className="pd-pop-icon" /><span className="truncate">{guild.name}</span><Check aria-hidden className="ml-auto" />
            </span>
            {others.slice(0, 8).map((g) => (
              <Link key={g.id} to="/dashboard/$guildId/$tab" params={{ guildId: g.id, tab }} className="pd-pop-row" role="menuitem" onClick={() => { servers.setOpen(false); onPick?.(); }}>
                <GuildIcon g={g} size={64} className="pd-pop-icon" /><span className="truncate">{g.name}</span>
              </Link>
            ))}
            <hr className="pd-pop-rule" />
            <Link to="/dashboard" className="pd-pop-row" role="menuitem">All your servers</Link>
          </div>
        )}
      </div>

      <button type="button" className="pd-search" onClick={onFind}>
        <Search aria-hidden /><span>Search settings</span><kbd>Ctrl K</kbd>
      </button>

      {/* "My server" stands out on its own above the settings (hesis, 20:40 on 2026-11-27: "make the my server a bit more
          of a prominent tab button since it's significant and I want ppl to see it"). */}
      <Link to="/dashboard/$guildId/$tab" params={{ guildId: guild.id, tab: "server" }} onClick={onPick} className="pd-mine" data-on={tab === "server" || undefined}>
        <i aria-hidden><Hash /></i>
        <span><b>My server</b><small>Channels, members and chat</small></span>
        <ChevronRight aria-hidden className="pd-mine-go" />
      </Link>

      <nav className="pd-nav pn-nav no-scrollbar" aria-label="Server settings">
        {GUILD_NAV.map((group) => {
          const shut = isFolded(group.group);
          return (
            <div key={group.group} className="pd-group">
              <button type="button" className="pd-group-name" aria-expanded={!shut} onClick={() => toggle(group.group)}>
                {group.group}<ChevronDown aria-hidden className={cn("pd-chev-sm", shut && "-rotate-90")} />
              </button>
              {!shut && (
                <div className="pd-items">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const on = item.id === tab;
                    return (
                      <Link key={item.id} to="/dashboard/$guildId/$tab" params={{ guildId: guild.id, tab: item.id }} onClick={onPick} className="pd-item" data-on={on || undefined} aria-current={on ? "page" : undefined}>
                        <Icon aria-hidden /><span>{item.label}</span>{item.badge && <em className="pd-badge">{item.badge === "PLUS" ? "Premium" : item.badge}</em>}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="pd-me-wrap" ref={account.box}>
        {account.open && (
          <div className="pd-pop pd-pop-up" role="menu">
            <Link to="/dashboard" className="pd-pop-row" role="menuitem">Your servers</Link>
            <button type="button" className="pd-pop-row" role="menuitem" onClick={() => { account.setOpen(false); appearance.open(); }}>Appearance</button>
            <Link to="/changelog" className="pd-pop-row" role="menuitem">Changelog</Link>
            <Link to="/docs" className="pd-pop-row" role="menuitem">Docs</Link>
            <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="pd-pop-row" role="menuitem">Support server</a>
            <a href={INVITE_URL} className="pd-pop-row" role="menuitem">Add rival to a server</a>
            <Link to="/" className="pd-pop-row" role="menuitem">Home</Link>
            <hr className="pd-pop-rule" />
            <form method="post" action="/api/public/auth/logout"><button type="submit" className="pd-pop-row pd-pop-out" role="menuitem">Log out</button></form>
          </div>
        )}
        <button type="button" className="pd-me" aria-haspopup="menu" aria-expanded={account.open} onClick={() => account.setOpen(!account.open)}>
          <img src={userAvatar(user)} alt="" />
          <span className="min-w-0 flex-1">
            <b>{name}<ChevronDown aria-hidden className={cn("pd-chev-sm", account.open && "rotate-180")} /></b>
            <small>@{user.username}</small>
          </span>
        </button>
      </div>
    </div>
  );
}
