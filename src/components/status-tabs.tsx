// The switch at the top of /status and /stats (hesis, 2026-11-23: the status page after stain.app's,
// with rival's numbers on a tab of their own that updates live).
import { Link, useRouterState } from "@tanstack/react-router";

/**
 * The switch, with the page's name beside it on the same line (hesis, 16:49 on 2026-11-23: "make the live
 * stats text be beside the Live stats button, and bring everything up to close the space"; at 17:05 he
 * had it made bigger and moved right next to the switch).
 */
export function StatusTabs({ title }: { title: string }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="ss-bar">
      <nav className="ss-tabs" aria-label="Status or stats">
        <Link to="/status" className="ss-tab" data-on={pathname === "/status" || undefined}>Status</Link>
        <Link to="/stats" className="ss-tab" data-on={pathname === "/stats" || undefined}><i className="ss-live-dot" aria-hidden /> Live stats</Link>
      </nav>
      {/* A long name ("System status") is set a little smaller on a phone, so it is never cut off beside the switch. */}
      <h1 className="ss-bar-title" data-long={title.length > 11 ? "" : undefined}>{title}</h1>
    </div>
  );
}
