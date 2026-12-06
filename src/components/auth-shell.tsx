import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SiteName } from "@/components/site-shell";

/**
 * The login and welcome pages: one narrow column. The site's name on the left of the top row and where
 * you are in the four steps on the right (logging in is the first, the three welcome questions the
 * rest), then the page. hesis asked for this look on 2026-11-22 from a screenshot of another site's
 * sign-up steps; the showcase panel it replaces had example events that were not real.
 */
export function AuthShell({ children, footer, at }: { children: ReactNode; footer?: ReactNode; at?: number }) {
  return (
    <div className="au">
      <header className="au-top">
        <Link to="/" aria-label="rival home" className="nx-bar-name"><SiteName /></Link>
        {at !== undefined && (
          <ol className="au-steps" aria-label={`Step ${at + 1} of 4`}>
            {[0, 1, 2, 3].map((n) => <li key={n} data-on={n === at || undefined} data-done={n < at || undefined}>{n + 1}</li>)}
          </ol>
        )}
      </header>
      <main className="au-main">{children}</main>
      {footer && <footer className="au-foot">{footer}</footer>}
    </div>
  );
}

export function LegalLinks() {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-[#888d99]">
      <Link to="/terms" className="hover:text-white">Terms of Service</Link>
      <Link to="/privacy" className="hover:text-white">Privacy Policy</Link>
    </div>
  );
}
