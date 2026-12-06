import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Check, Headphones, Loader2 } from "lucide-react";
import { useState } from "react";
import { AuthShell, LegalLinks } from "@/components/auth-shell";
import { IconTile } from "@/components/g";
import { DiscordIcon } from "@/components/icons";
import { completeOnboarding, FOUND_VIA, SIZES, USES } from "@/lib/onboarding.functions";
import { sessionQuery } from "@/lib/queries";
import { SUPPORT_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/welcome")({
  head: () => ({ meta: [{ title: "Welcome — rival" }, { name: "robots", content: "noindex" }] }),
  validateSearch: (s: Record<string, unknown>) => ({
    next: typeof s["next"] === "string" && (/^\/[\w\-./?=&#%]*$/.test(s["next"]) && !s["next"].startsWith("//") || /^https:\/\/([a-z0-9-]+\.)?rival\.rest(\/[\w\-./?=&#%]*)?$/i.test(s["next"])) ? s["next"] : "/dashboard",
    joined: s["joined"] === "1" || s["joined"] === 1,
  }),
  component: Welcome,
});

const STEPS = 3;

function Welcome() {
  const { next, joined } = Route.useSearch();
  const { data: session, isLoading } = useQuery(sessionQuery);
  const save = useServerFn(completeOnboarding);
  const [step, setStep] = useState(0);
  const [foundVia, setFoundVia] = useState<string | null>(null);
  const [foundOther, setFoundOther] = useState("");
  const [uses, setUses] = useState<string[]>([]);
  const [size, setSize] = useState<string | null>(null);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const name = session?.user.global_name ?? session?.user.username ?? "";
  const avatar = session?.user.avatar ? `https://cdn.discordapp.com/avatars/${session.user.id}/${session.user.avatar}.png?size=96` : null;

  if (isLoading)
    return <AuthShell><div className="grid place-items-center py-20 text-[#888d99]"><Loader2 className="size-5 animate-spin" /></div></AuthShell>;
  if (!session)
    return (
      <AuthShell>
        <h1 className="g-h1 !text-[32px]">Log in first</h1>
        <p className="g-lead mt-3">Your login expired before the welcome steps were done.</p>
        <a href={`/api/public/auth/login?next=${encodeURIComponent(next)}`} className="g-btn g-btn-blurple g-btn-lg mt-7 w-full"><DiscordIcon className="size-5" /> Continue with Discord</a>
      </AuthShell>
    );

  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      await save({ data: { foundVia: foundVia as never, foundOther: foundOther || null, uses: uses as never, serverSize: size as never, acceptTerms: true, joinedSupport: joined } });
      window.location.href = next;
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^.*?:\s(?=Please|Your|Couldn)/, "") : "Something went wrong.");
      setBusy(false);
    }
  };

  return (
    <AuthShell at={step + 1} footer={<LegalLinks />}>

      {step === 0 && (
        <div key="s0" className="g-rise">
          <div className="flex items-center gap-3.5">
            {avatar ? <img src={avatar} alt="" className="size-12 rounded-full" /> : <span className="grid size-12 place-items-center rounded-full bg-[#1b1d24] font-semibold text-white">{name.slice(0, 1).toUpperCase()}</span>}
            <div className="text-[14px] text-[#888d99]">Logged in as<div className="text-[16px] font-medium text-white">{name}</div></div>
          </div>
          <h1 className="g-h1 mt-7 !text-[32px] sm:!text-[36px]">Welcome to rival</h1>
          <p className="g-lead mt-2 !text-[16px]">Two quick questions, then you&apos;re in. How did you find rival?</p>
          <div className="mt-6 grid grid-cols-2 gap-2">
            {FOUND_VIA.map((f) => (
              <button key={f.id} type="button" onClick={() => setFoundVia(f.id)} aria-pressed={foundVia === f.id} className={cn("wl-option", foundVia === f.id && "wl-option-on", f.id === "other" && "col-span-2")}>
                {f.label}{foundVia === f.id && <Check className="size-4" />}
              </button>
            ))}
          </div>
          {foundVia === "other" && (
            <input autoFocus value={foundOther} onChange={(e) => setFoundOther(e.target.value.slice(0, 80))} placeholder="Where was it?" className="g-input g-rise mt-2.5" />
          )}
          <div className="mt-7 flex gap-2.5">
            <button type="button" onClick={() => setStep(1)} className="g-btn g-btn-dark g-btn-lg">Skip</button>
            <button type="button" onClick={() => setStep(1)} disabled={!foundVia} className="g-btn g-btn-light g-btn-lg flex-1">Next <ArrowRight /></button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div key="s1" className="g-rise">
          <h1 className="g-h1 !text-[32px] sm:!text-[36px]">What will you use it for?</h1>
          <p className="g-lead mt-2 !text-[16px]">Pick as many as you like. We use this to decide what to build next.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {USES.map((u) => {
              const on = uses.includes(u);
              return (
                <button key={u} type="button" aria-pressed={on} onClick={() => setUses(on ? uses.filter((x) => x !== u) : [...uses, u])} className={cn("wl-chip", on && "wl-chip-on")}>
                  {on && <Check className="size-3.5" />}{u}
                </button>
              );
            })}
          </div>
          <div className="mt-8 text-[15px] font-medium text-white">How big is your server?</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {SIZES.map((s) => (
              <button key={s.id} type="button" aria-pressed={size === s.id} onClick={() => setSize(size === s.id ? null : s.id)} className={cn("wl-chip", size === s.id && "wl-chip-on")}>{s.label}</button>
            ))}
          </div>
          <div className="mt-8 flex gap-2.5">
            <button type="button" onClick={() => setStep(0)} aria-label="Back" className="g-btn g-btn-dark g-btn-lg !px-4"><ArrowLeft /></button>
            <button type="button" onClick={() => setStep(2)} className="g-btn g-btn-light g-btn-lg flex-1">{uses.length || size ? "Next" : "Skip"} <ArrowRight /></button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div key="s2" className="g-rise">
          <h1 className="g-h1 !text-[32px] sm:!text-[36px]">Almost done</h1>
          <p className="g-lead mt-2 !text-[16px]">One last thing before your dashboard.</p>

          <div className="g-panel mt-6">
            <label className="g-row cursor-pointer !items-start">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="wl-check" />
              <div className="g-row-main">
                <div className="text-[15px] font-medium text-white">I agree to the Terms and Privacy Policy</div>
                <div className="mt-1 text-[13.5px] leading-relaxed font-light text-[#888d99]">
                  I&apos;m old enough to use Discord where I live, and I&apos;ve read rival&apos;s{" "}
                  <Link to="/terms" target="_blank" className="text-white underline underline-offset-4">Terms of Service</Link> and{" "}
                  <Link to="/privacy" target="_blank" className="text-white underline underline-offset-4">Privacy Policy</Link>.
                </div>
              </div>
            </label>
            <div className="g-row">
              <IconTile icon={Headphones} size="sm" />
              <div className="g-row-main">
                <div className="text-[15px] font-medium text-white">{joined ? "You're in the support server" : "Support server"}</div>
                <div className="mt-0.5 text-[13.5px] font-light text-[#888d99]">{joined ? "Ask anything there, any time." : "Help, updates and giveaways."}</div>
              </div>
              {joined
                ? <span className="grid size-7 place-items-center rounded-full bg-white text-black"><Check className="size-4" strokeWidth={3} /></span>
                : <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="g-btn g-btn-dark g-btn-sm">Join</a>}
            </div>
          </div>

          {error && <p role="alert" className="mt-4 text-[14px] text-[#ff8a8a]">{error}</p>}
          <div className="mt-7 flex gap-2.5">
            <button type="button" onClick={() => setStep(1)} aria-label="Back" className="g-btn g-btn-dark g-btn-lg !px-4"><ArrowLeft /></button>
            <button type="button" onClick={finish} disabled={!terms || busy} className="g-btn g-btn-blurple g-btn-lg flex-1">
              {busy ? <Loader2 className="animate-spin" /> : null}{busy ? "Saving…" : "Open my dashboard"} {!busy && <ArrowRight />}
            </button>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
