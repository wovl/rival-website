// The "are you human" page: Cloudflare Turnstile in a card, shown instead of the site until it is passed
// (see src/lib/human.server.ts for when that is). hc-* styles. The widget hands the page a token; the
// server checks it with Cloudflare and answers with the cookie that remembers the pass.
import { useEffect, useRef, useState } from "react";
import { passHumanCheck } from "@/lib/human.functions";

type Turnstile = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window { turnstile?: Turnstile }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Turnstile> | null = null;

/** Cloudflare's script, loaded once. Fails after 15 seconds, or straight away when something blocks it. */
function turnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = SCRIPT;
    tag.async = true;
    const fail = () => { loading = null; tag.remove(); reject(new Error("blocked")); };
    const timer = window.setTimeout(fail, 15_000);
    tag.onload = () => { window.clearTimeout(timer); if (window.turnstile) resolve(window.turnstile); else fail(); };
    tag.onerror = () => { window.clearTimeout(timer); fail(); };
    document.head.appendChild(tag);
  });
  return loading;
}

export function HumanCheck({ siteKey, ray, onPass }: { siteKey: string; ray: string | null; onPass: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const passed = useRef(onPass);
  passed.current = onPass;

  useEffect(() => {
    let gone = false;
    let id: string | undefined;
    let api: Turnstile | undefined;
    setBlocked(false);
    turnstile().then((loaded) => {
      if (gone || !box.current) return;
      api = loaded;
      id = loaded.render(box.current, {
        sitekey: siteKey,
        theme: "light",
        size: "flexible",
        callback: async (token: string) => {
          setNote("Checking with the server…");
          try {
            const result = await passHumanCheck({ data: { token } });
            if (gone) return;
            if (result.ok) return passed.current();
            setNote(result.reason ?? "That didn't go through. Try it again.");
          } catch {
            if (gone) return;
            setNote("rival couldn't be reached. Check your connection and try again.");
          }
          if (id) loaded.reset(id);
        },
        "error-callback": (code: string) => {
          if (!gone) setNote(`Cloudflare couldn't run the check (${code}). Reload the page, or turn off any content blocker for this site.`);
          return true;
        },
        "expired-callback": () => { if (!gone && id) loaded.reset(id); },
        "timeout-callback": () => { if (!gone && id) loaded.reset(id); },
      });
    }).catch(() => {
      if (gone) return;
      setBlocked(true);
      setNote("The check couldn't load. A content blocker or your network may be stopping Cloudflare.");
    });
    return () => {
      gone = true;
      if (api && id) { try { api.remove(id); } catch { /* already gone */ } }
    };
  }, [siteKey, attempt]);

  return (
    <main className="hc">
      <div className="hc-in">
        <div className="hc-brand">
          <span>rival</span>
        </div>
        <section className="hc-card" aria-labelledby="hc-title">
          <h1 id="hc-title" className="hc-title">security check</h1>
          <p className="hc-sub">verification required to continue</p>
          <span className="hc-line" aria-hidden />
          <div ref={box} className="hc-widget" />
          {note && <p className="hc-note" role="status">{note}</p>}
          {blocked && <button type="button" className="hc-retry" onClick={() => { setNote(null); setAttempt((n) => n + 1); }}>Try again</button>}
          <noscript><p className="hc-note">This check needs JavaScript. Turn it on for rival.cx and reload.</p></noscript>
          {ray && (
            <>
              <span className="hc-line" aria-hidden />
              <p className="hc-ray">ray id: {ray}</p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
