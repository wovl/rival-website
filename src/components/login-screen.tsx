import { PREMIUM_ON } from "@/lib/premium-switch";
import { ArrowRight, CircleHelp, Headphones, LifeBuoy, Lock } from "lucide-react";
import { useState } from "react";
import { DiscordIcon } from "@/components/icons";
import { Toggle } from "@/components/g";
import { SUPPORT_URL } from "@/lib/site";
import { AuthShell, LegalLinks } from "@/components/auth-shell";

const ERRORS: Record<string, string> = {
  state: "That sign-in link expired. Try again.",
  token: "Discord didn't hand back a sign-in. Try again.",
  profile: "Discord didn't share your profile. Try again.",
  config: "Logging in isn't set up on this site yet.",
};

const LINKS: [string, string, string][] = [
  ["Commands", "rival.cx/commands", "/commands"],
  ...(PREMIUM_ON ? [["Premium", "rival.cx/premium", "/premium"] as [string, string, string]] : []),
  ["Guides", "rival.cx/docs", "/docs"],
  ["Status", "rival.cx/status", "/status"],
];

/** The log-in page: one button to Discord, the support-server switch, what rival sees, and the ways to get help. */
export function LoginScreen({ error, next = "/dashboard" }: { error?: string | undefined; next?: string }) {
  const [join, setJoin] = useState(true);
  const [going, setGoing] = useState(false);
  const href = `/api/public/auth/login?next=${encodeURIComponent(next)}${join ? "&join=1" : ""}`;

  return (
    <AuthShell at={0} footer={<><p>By continuing you agree to rival&apos;s Terms of Service and Privacy Policy.</p><div className="mt-2"><LegalLinks /></div></>}>
      <h1 className="au-h1">Log in to rival</h1>
      <p className="au-lead">Sign in with Discord to manage your servers. It takes a few seconds and you come straight back here.</p>

      {error && <p role="alert" className="au-card au-error">{ERRORS[error] ?? "Sign-in didn't finish. Try again."}</p>}

      <label className="au-card au-join">
        <Headphones aria-hidden />
        <span className="min-w-0 flex-1">Join the rival support server<small>Help, updates and giveaways. Leave any time.</small></span>
        <Toggle on={join} onChange={setJoin} label="Join the rival support server" />
      </label>
      <a href={href} onClick={() => setGoing(true)} aria-busy={going} className="au-card au-go">
        <DiscordIcon className="size-[22px]" /> {going ? "Opening Discord…" : "Continue with Discord"} {!going && <ArrowRight aria-hidden />}
      </a>
      <p className="au-fine">
        <Lock aria-hidden /> rival only sees your name, avatar and the servers you&apos;re in. Never your messages, email or password.{join && " With the switch on, Discord also adds you to the support server."}
      </p>

      <h2 className="au-h2">Quick links</h2>
      <ul className="au-links">
        {LINKS.map(([label, shown, to]) => <li key={to}><span>{label}</span><i aria-hidden>•</i><a href={to}>{shown}</a></li>)}
      </ul>

      <h2 className="au-h2">Support</h2>
      <div className="au-pair">
        <a href="/support" className="au-card au-btn"><LifeBuoy aria-hidden /> Support forum</a>
        <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="au-card au-btn"><DiscordIcon className="size-[20px]" /> Discord server</a>
      </div>
      <a href="/docs" className="au-card au-btn"><CircleHelp aria-hidden /> Documentation</a>
    </AuthShell>
  );
}
