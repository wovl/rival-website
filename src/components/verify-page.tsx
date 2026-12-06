import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, ExternalLink, Loader2, Star, Trash2, X } from "lucide-react";
import { useState } from "react";
import { AuthShell, LegalLinks } from "@/components/auth-shell";
import { DiscordIcon } from "@/components/icons";
import { checkRobloxCode, getVerifyPage, setRobloxDefault, setRobloxServer, startRobloxCode, unlinkRoblox, type RobloxAccount } from "@/lib/roblox.functions";

export type VerifySearch = { linked?: string; added?: number; removed?: number; error?: string; why?: string };
/** The search part of rival.cx/verify. Every field is left out when absent, so the address stays clean. The router
 * reads query values as JSON, so a name made of digits arrives as a number and is turned back into text. */
export function verifySearch(s: Record<string, unknown>): VerifySearch {
  const out: VerifySearch = {};
  const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  if (str(s["linked"])) out.linked = str(s["linked"]).slice(0, 40);
  if (s["added"] !== undefined && Number.isFinite(Number(s["added"]))) out.added = Number(s["added"]);
  if (s["removed"] !== undefined && Number.isFinite(Number(s["removed"]))) out.removed = Number(s["removed"]);
  if (str(s["error"])) out.error = str(s["error"]).slice(0, 20);
  if (str(s["why"])) out.why = str(s["why"]).slice(0, 200);
  return out;
}
export const verifyHead = () => ({ meta: [{ title: "Verify with Roblox — rival" }, { name: "description", content: "Link your Roblox account to rival." }, { name: "robots", content: "noindex" }] });

/**
 * Roblox verification (the bot's `verify`, like RoWifi's dashboard; hesis, 2026-12-04). Log in with Discord, then
 * link Roblox accounts with Roblox's own sign-in (/api/public/roblox/login) or, until that is set up or as a
 * second way, with a code put in the Roblox profile (the bot reads it back). /verify/<server id> comes from that
 * server's Link Account button: once linked, the person's roles there are brought up to date. The server is in
 * the path, not the query, because the router would read a long number in the query as a number and lose digits.
 */
const ERRORS: Record<string, string> = {
  cancelled: "Roblox's sign-in was cancelled, so nothing was linked.",
  expired: "That sign-in took too long or was opened twice. Start again.",
  login: "Your Discord login changed during the sign-in. Start again.",
  setup: "Signing in with Roblox isn't set up yet. Use a code instead, below.",
  roblox: "Roblox didn't confirm the sign-in. Try again in a minute.",
  bot: "rival can't be reached right now, so nothing was linked. Try again in a minute.",
  refused: "rival couldn't link that account.",
};
const page = { queryKey: ["verify-page"], queryFn: () => getVerifyPage() };

export function VerifyPage({ guild, search }: { guild: string; search: VerifySearch }) {
  const { data, isLoading } = useQuery(page);
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["verify-page"] });
  const back = `/verify${guild ? `/${guild}` : ""}`;

  if (isLoading || !data)
    return <AuthShell><div className="grid place-items-center py-20 text-[#888d99]"><Loader2 className="size-5 animate-spin" /></div></AuthShell>;

  if (!data.user)
    return (
      <AuthShell footer={<LegalLinks />}>
        <h1 className="au-h1">Link your Roblox account</h1>
        <p className="au-lead">Log in with Discord, then sign in with Roblox. rival gives you your server&apos;s roles and nickname from your Roblox groups.</p>
        <a href={`/api/public/auth/login?next=${encodeURIComponent(back)}`} className="g-btn g-btn-blurple g-btn-lg mt-7 w-full"><DiscordIcon className="size-5" /> Continue with Discord</a>
      </AuthShell>
    );

  const avatar = data.user.avatar ? `https://cdn.discordapp.com/avatars/${data.user.id}/${data.user.avatar}.png?size=96` : null;
  return (
    <AuthShell footer={<LegalLinks />}>
      <div className="flex items-center gap-3.5">
        {avatar ? <img src={avatar} alt="" className="size-12 rounded-full" /> : <span className="grid size-12 place-items-center rounded-full bg-[#1b1d24] font-semibold text-white">{data.user.username.slice(0, 1).toUpperCase()}</span>}
        <div className="text-[14px] text-[#888d99]">Logged in as<div className="text-[16px] font-medium text-white">{data.user.username}</div></div>
      </div>

      {search.linked && (
        <div className="rv-done" role="status">
          <Check aria-hidden />
          <div>
            <b>You have been successfully verified</b>
            <span>Your Discord account is linked to <strong>{search.linked}</strong>.{search.added !== undefined ? ` Your roles in that server are up to date (${search.added} added, ${search.removed} removed).` : " Run /update in your server to get your roles."}</span>
          </div>
        </div>
      )}
      {search.error && <p className="rv-error" role="alert">{ERRORS[search.error] ?? "Something went wrong."}{search.why ? ` ${search.why}` : ""}</p>}
      {data.offline && <p className="rv-error" role="alert">rival can&apos;t be reached right now, so your accounts can&apos;t be shown. Try again in a minute.</p>}

      <h1 className="au-h1 mt-9">Roblox accounts</h1>
      <p className="au-lead">Manage the Roblox accounts linked to your Discord account. Your default is used in every server, unless you pick another for one.</p>

      <div className="rv-list">
        {data.accounts.length === 0 && !data.offline && <p className="rv-empty">No Roblox account linked yet.</p>}
        {data.accounts.map((a) => <AccountRow key={a.id} a={a} guild={guild} usedHere={Boolean(guild) && data.picks.find((p) => p.guildId === guild)?.robloxId === a.id} onChange={refresh} />)}
      </div>

      <LinkNew setup={data.setup} guild={guild} onLinked={refresh} />

      {data.picks.length > 0 && (
        <>
          <h2 className="rv-h2">Per-server accounts</h2>
          <div className="rv-list">
            {data.picks.map((p) => {
              const acc = data.accounts.find((a) => a.id === p.robloxId);
              return <PickRow key={p.guildId} guildId={p.guildId} name={p.guildName ?? `Server ${p.guildId}`} account={acc?.name ?? p.robloxId} onChange={refresh} />;
            })}
          </div>
        </>
      )}
    </AuthShell>
  );
}

function AccountRow({ a, guild, usedHere, onChange }: { a: RobloxAccount; guild: string; usedHere: boolean; onChange: () => void }) {
  const makeDefault = useServerFn(setRobloxDefault);
  const useHere = useServerFn(setRobloxServer);
  const remove = useServerFn(unlinkRoblox);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (what: string, fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(what); setError(null);
    const r = await fn().catch(() => ({ ok: false, error: "That didn't work." }));
    setBusy(null);
    if (!r.ok) setError(r.error ?? "That didn't work.");
    else onChange();
  };
  return (
    <div className="rv-acc">
      {a.avatar ? <img src={a.avatar} alt="" className="rv-head" /> : <span className="rv-head" />}
      <div className="rv-acc-main">
        <div className="rv-acc-name">
          <a href={`https://www.roblox.com/users/${a.id}/profile`} target="_blank" rel="noopener noreferrer">{a.displayName || a.name}</a>
          {a.default && <span className="rv-tag">Default</span>}
          {usedHere && <span className="rv-tag rv-tag-here">This server</span>}
        </div>
        <span className="rv-acc-sub">@{a.name}</span>
        {error && <span className="rv-acc-err">{error}</span>}
      </div>
      <div className="rv-acc-act">
        {!a.default && <button type="button" className="rv-mini" disabled={Boolean(busy)} onClick={() => void run("d", () => makeDefault({ data: { robloxId: a.id } }))} title="Make default"><Star aria-hidden />{busy === "d" ? "…" : "Default"}</button>}
        {guild && !usedHere && <button type="button" className="rv-mini" disabled={Boolean(busy)} onClick={() => void run("g", () => useHere({ data: { guildId: guild, robloxId: a.id } }))}>{busy === "g" ? "…" : "Use here"}</button>}
        <button type="button" className="rv-mini rv-mini-danger" disabled={Boolean(busy)} aria-label={`Unlink ${a.name}`} onClick={() => { if (window.confirm(`Unlink ${a.name}?`)) void run("x", () => remove({ data: { robloxId: a.id } })); }}><Trash2 aria-hidden /></button>
      </div>
    </div>
  );
}

function PickRow({ guildId, name, account, onChange }: { guildId: string; name: string; account: string; onChange: () => void }) {
  const reset = useServerFn(setRobloxServer);
  const [busy, setBusy] = useState(false);
  return (
    <div className="rv-acc">
      <div className="rv-acc-main"><div className="rv-acc-name">{name}</div><span className="rv-acc-sub">uses @{account}</span></div>
      <button type="button" className="rv-mini" disabled={busy} onClick={async () => { setBusy(true); await reset({ data: { guildId, robloxId: null } }).catch(() => null); setBusy(false); onChange(); }}><X aria-hidden />Use default</button>
    </div>
  );
}

function LinkNew({ setup, guild, onLinked }: { setup: boolean; guild: string; onLinked: () => void }) {
  const start = useServerFn(startRobloxCode);
  const check = useServerFn(checkRobloxCode);
  const [open, setOpen] = useState(!setup);
  const [name, setName] = useState("");
  const [code, setCode] = useState<{ code: string; user: { id: string; name: string } } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const begin = async () => {
    setBusy(true); setError(null);
    const r = await start({ data: { username: name.trim() } }).catch(() => ({ ok: false as const, error: "Give a Roblox username (3 to 20 letters, digits or _)." }));
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setCode({ code: r.code, user: r.user });
  };
  const verify = async () => {
    setBusy(true); setError(null);
    const r = await check({ data: guild ? { guild } : {} }).catch(() => ({ ok: false as const, error: "That didn't work." }));
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setDone(r.linked || code?.user.name || ""); setCode(null); setName(""); onLinked();
  };

  return (
    <section className="rv-link">
      <h2 className="rv-h2">Link a Roblox account</h2>
      {setup && (
        <a href={`/api/public/roblox/login${guild ? `?guild=${guild}` : ""}`} className="g-btn g-btn-blurple g-btn-lg w-full">Sign in with Roblox <ExternalLink className="size-4" aria-hidden /></a>
      )}
      {done && <p className="rv-ok"><Check aria-hidden /> Linked to <b>{done}</b>.{guild ? " Your roles in that server are up to date." : " Run /update in your server to get your roles."}</p>}
      {setup && !open && <button type="button" className="rv-alt" onClick={() => setOpen(true)}>Or link with a code in your Roblox profile</button>}
      {open && !code && (
        <div className="rv-code">
          {!setup && <p className="au-lead !mt-0">Put a short code in your Roblox profile&apos;s About and rival checks it there.</p>}
          <label className="rv-label" htmlFor="rv-name">Your Roblox username</label>
          <div className="rv-row">
            <input id="rv-name" className="rv-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Username" maxLength={20} autoComplete="off" onKeyDown={(e) => { if (e.key === "Enter" && name.trim().length >= 3) void begin(); }} />
            <button type="button" className="g-btn g-btn-blurple" disabled={busy || name.trim().length < 3} onClick={() => void begin()}>{busy ? <Loader2 className="size-4 animate-spin" /> : "Get a code"}</button>
          </div>
        </div>
      )}
      {code && (
        <div className="rv-code">
          <ol className="rv-steps">
            <li>Open <a href={`https://www.roblox.com/users/${code.user.id}/profile`} target="_blank" rel="noopener noreferrer">{code.user.name}&apos;s profile</a> and press the pencil next to <b>About</b>.</li>
            <li>Put this anywhere in it and save:
              <button type="button" className="rv-the-code" onClick={() => { void navigator.clipboard?.writeText(code.code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>
                <code>{code.code}</code>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              </button>
            </li>
            <li>Press <b>Check</b>. You can take the code out again afterwards.</li>
          </ol>
          <div className="rv-row">
            <button type="button" className="g-btn g-btn-blurple flex-1" disabled={busy} onClick={() => void verify()}>{busy ? <Loader2 className="size-4 animate-spin" /> : "Check"}</button>
            <button type="button" className="g-btn g-btn-dark" onClick={() => { setCode(null); setError(null); }}>Cancel</button>
          </div>
          <p className="rv-fine">The code works for 20 minutes.</p>
        </div>
      )}
      {error && <p className="rv-error" role="alert">{error}</p>}
    </section>
  );
}
