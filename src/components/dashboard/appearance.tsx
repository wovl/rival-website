import { PREMIUM_ON } from "@/lib/premium-switch";
// The dashboard's Appearance settings, the way Discord's work: a few plain themes for everyone, and colour
// themes (a gradient behind every panel, or two colours of your own) for Premium. Anyone can try a colour
// theme; it stays on while the Appearance window is open, and only Premium keeps it.
//
// A theme is only CSS variables on the frame (data-dc-theme on .dc-app, styles under "Appearance" in
// styles.css), so nothing on any page has to know about it. The choice is kept in this browser
// (localStorage), the same as the rest of the dashboard's own preferences.
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, Crown, Palette, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { OverlayPortal } from "@/components/overlay-portal";
import { botApi } from "@/lib/bot-api";
import { cn } from "@/lib/utils";

export type Look = { id: string; a?: string; b?: string; angle?: number };

type Solid = { id: string; label: string; swatch: string };
type Gradient = { id: string; label: string; angle: number; stops: string[] };

/** The plain themes, free for everyone. Graphite is rival's own and the default. */
export const SOLIDS: Solid[] = [
  { id: "dark", label: "Graphite", swatch: "#0b0b0d" },
  { id: "onyx", label: "Onyx", swatch: "#000000" },
  { id: "ash", label: "Ash", swatch: "#2a2a2f" },
];

/** The colour themes (Premium). Dark enough for white text, in the order of a colour wheel. */
export const GRADIENTS: Gradient[] = [
  { id: "ember", label: "Ember", angle: 150, stops: ["#6b2312", "#3d0f19", "#1c0a12"] },
  { id: "cherry", label: "Cherry", angle: 150, stops: ["#6e1024", "#3e0a1c", "#16060c"] },
  { id: "sunset", label: "Sunset", angle: 135, stops: ["#7a3216", "#5a1a3a", "#261040"] },
  { id: "sand", label: "Sand", angle: 150, stops: ["#5a4426", "#3a2c1c", "#1c160f"] },
  { id: "moss", label: "Moss", angle: 150, stops: ["#2f4a17", "#173a2a", "#0b1f18"] },
  { id: "mint", label: "Mint", angle: 150, stops: ["#1c5c4c", "#12403a", "#0a2220"] },
  { id: "tide", label: "Tide", angle: 160, stops: ["#0d4a52", "#0c2a4a", "#0a1430"] },
  { id: "aurora", label: "Aurora", angle: 135, stops: ["#0f5145", "#163a5e", "#3a1a5c"] },
  { id: "steel", label: "Steel", angle: 160, stops: ["#34404e", "#1f2730", "#0e1116"] },
  { id: "dusk", label: "Dusk", angle: 150, stops: ["#4a2060", "#2a1546", "#120c26"] },
  { id: "bloom", label: "Bloom", angle: 150, stops: ["#6a2350", "#3a1440", "#1a0c22"] },
  { id: "neon", label: "Neon", angle: 135, stops: ["#4a127a", "#12306a", "#0a4a5a"] },
];

const KEY = "bounty:dash-theme";
const DEFAULT: Look = { id: "dark" };
const HEX = /^#[0-9a-f]{6}$/i;
const CUSTOM_START: Required<Look> = { id: "custom", a: "#5a2a7a", b: "#0e3a4a", angle: 145 };

/** Only what this file wrote is accepted back: a known theme, or two #rrggbb colours and an angle. */
function clean(raw: unknown): Look {
  if (!raw || typeof raw !== "object") return DEFAULT;
  const look = raw as Record<string, unknown>;
  const id = typeof look["id"] === "string" ? look["id"] : "";
  if (SOLIDS.some((theme) => theme.id === id) || GRADIENTS.some((theme) => theme.id === id)) return { id };
  if (id === "custom" && typeof look["a"] === "string" && HEX.test(look["a"]) && typeof look["b"] === "string" && HEX.test(look["b"])) {
    const angle = Number(look["angle"]);
    return { id, a: look["a"], b: look["b"], angle: Number.isFinite(angle) ? Math.round(Math.min(360, Math.max(0, angle))) : 145 };
  }
  return DEFAULT;
}

/** Colour themes and your own colours are Premium; the plain ones are not. */
export const isPaid = (look: Look) => !SOLIDS.some((theme) => theme.id === look.id);
export const lookLabel = (look: Look) => (look.id === "custom" ? "Your colours" : [...SOLIDS, ...GRADIENTS].find((theme) => theme.id === look.id)?.label ?? "Graphite");

/* ------------------------------------------------------------------------------------------ the store */

type Snap = { saved: Look; preview: Look | null; open: boolean };
const SERVER: Snap = { saved: DEFAULT, preview: null, open: false };
let snap: Snap = SERVER;
let loaded = false;
const listeners = new Set<() => void>();
const emit = (next: Partial<Snap>) => {
  snap = { ...snap, ...next };
  for (const listener of listeners) listener();
};
function read(): Look {
  try {
    return clean(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
  } catch {
    return DEFAULT;
  }
}
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  snap = { ...snap, saved: read() };
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  // Another tab changed it: follow along.
  const storage = (event: StorageEvent) => { if (event.key === KEY) emit({ saved: read() }); };
  window.addEventListener("storage", storage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", storage);
  };
};
const getSnapshot = () => {
  load();
  return snap;
};

export function useLook() {
  return useSyncExternalStore(subscribe, getSnapshot, () => SERVER);
}

export const appearance = {
  open: () => emit({ open: true }),
  /** Closing ends any preview: what was saved comes back. */
  close: () => emit({ open: false, preview: null }),
  preview: (look: Look | null) => emit({ preview: look }),
  save: (look: Look) => {
    const kept = clean(look);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(kept));
    } catch {
      /* private mode: it lasts until the page is closed */
    }
    emit({ saved: kept, preview: null });
  },
};

/* --------------------------------------------------------------------------------------- the colours */

/** How dark a colour is to the eye, 0 to 1. */
function lightness(hex: string) {
  const chan = (at: number) => {
    const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * chan(1) + 0.7152 * chan(3) + 0.0722 * chan(5);
}

export function gradientOf(look: Look): { css: string; dim: number } | null {
  const preset = GRADIENTS.find((theme) => theme.id === look.id);
  if (preset) return { css: `linear-gradient(${preset.angle}deg, ${preset.stops.join(", ")})`, dim: 0 };
  if (look.id === "custom" && look.a && look.b && HEX.test(look.a) && HEX.test(look.b)) {
    // Light colours get a dark veil over them, so white text stays readable on anything someone picks.
    const light = (lightness(look.a) + lightness(look.b)) / 2;
    return { css: `linear-gradient(${look.angle ?? 145}deg, ${look.a}, ${look.b})`, dim: Math.round(Math.min(0.72, Math.max(0, (light - 0.06) * 1.6)) * 100) / 100 };
  }
  return null;
}

/** The attributes that put a look on an element: the theme's name, and for colours the gradient itself. */
export function lookAttrs(look: Look): { "data-dc-theme": string; style?: CSSProperties } {
  const gradient = gradientOf(look);
  if (!gradient) return { "data-dc-theme": SOLIDS.some((theme) => theme.id === look.id) ? look.id : "dark" };
  return { "data-dc-theme": "grad", style: { "--dc-grad": gradient.css, "--dc-dim": String(gradient.dim) } as CSSProperties };
}

type PremiumMe = { me?: { active?: boolean; admin?: boolean } };
/** Whether the person has Premium: true or false once the bot has said, null while it is asked or out of reach. */
export function usePremium(): boolean | null {
  const mine = useQuery({ queryKey: ["premium-me"], queryFn: () => botApi<PremiumMe>("premium"), retry: false, staleTime: 5 * 60_000 });
  const me = (mine.data as PremiumMe | undefined)?.me;
  return me ? Boolean(me.active || me.admin) : null;
}

/** What the frame shows: a preview while there is one, otherwise what was saved. A colour theme saved while
 *  someone had Premium shows the plain theme once the bot says they no longer do (and comes back if they renew). */
export function useShownLook() {
  const { saved, preview, open } = useLook();
  const premium = usePremium();
  const shown = preview ?? (isPaid(saved) && premium === false ? DEFAULT : saved);
  return { shown, saved, preview, open, premium };
}

/* ------------------------------------------------------------------------------------------- the window */

function Mock({ look }: { look: Look }) {
  return (
    <div className="dc-ap-mock" {...lookAttrs(look)} aria-hidden>
      <span className="dc-ap-mock-rail"><i /><i /><i /><i /></span>
      <span className="dc-ap-mock-list"><b /><i /><i data-on /><i /><i /><i /></span>
      <span className="dc-ap-mock-page">
        <b />
        <span className="dc-ap-mock-msg"><i /><span><b /><em /></span></span>
        <span className="dc-ap-mock-msg"><i /><span><b /><em /><em /></span></span>
        <span className="dc-ap-mock-card"><em /><em /></span>
      </span>
    </div>
  );
}

const same = (a: Look, b: Look) => a.id === b.id && (a.id !== "custom" || (a.a === b.a && a.b === b.b && a.angle === b.angle));

/** Settings > Appearance, for the dashboard. Opened from your profile (the palette button or the menu). */
export function AppearanceDialog() {
  const { shown, saved, preview, premium } = useShownLook();
  const [mine, setMine] = useState<Required<Look>>(() => (saved.id === "custom" ? { ...CUSTOM_START, ...saved } as Required<Look> : CUSTOM_START));
  // Until the bot has answered, a choice is kept; once it says no Premium, the frame shows the plain theme again.
  const paid = premium !== false;
  const close = appearance.close;

  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", key);
    };
  }, [close]);

  // Plain themes are saved straight away. Colour themes are saved with Premium, and tried on without it.
  const pick = (look: Look) => {
    if (!isPaid(look) || paid) appearance.save(look);
    else appearance.preview(look);
  };
  const tryMine = (next: Required<Look>) => {
    setMine(next);
    appearance.preview(next);
  };
  const trying = preview && !same(preview, saved) ? preview : null;

  return (
    <OverlayPortal>
      <div className="dc-ap-wrap" role="dialog" aria-modal="true" aria-labelledby="dc-ap-title">
        <button type="button" className="dc-ap-scrim" aria-label="Close" tabIndex={-1} onClick={close} />
        <div className="dc-ap">
          <div className="dc-ap-head">
            <Palette aria-hidden />
            <h2 id="dc-ap-title">Appearance</h2>
            <button type="button" className="dc-ap-x" aria-label="Close" onClick={close}><X /></button>
          </div>
          <div className="dc-ap-body no-scrollbar">
            <Mock look={shown} />

            <section>
              <h3 className="dc-ap-h">Theme</h3>
              <div className="dc-ap-row">
                {SOLIDS.map((theme) => {
                  const on = same(shown, { id: theme.id });
                  return (
                    <button key={theme.id} type="button" className="dc-ap-dot" aria-pressed={on} aria-label={theme.label} title={theme.label} onClick={() => pick({ id: theme.id })}>
                      <span style={{ background: theme.swatch }}>{on && <Check />}</span>
                      <small>{theme.label}</small>
                    </button>
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="dc-ap-h">Colour themes {PREMIUM_ON && <span className="dc-ap-pro"><Crown /> Premium</span>}</h3>
              <div className="dc-ap-grid">
                {GRADIENTS.map((theme) => {
                  const on = same(shown, { id: theme.id });
                  return (
                    <button key={theme.id} type="button" className="dc-ap-dot" aria-pressed={on} aria-label={theme.label} title={theme.label} onClick={() => pick({ id: theme.id })}>
                      <span style={{ background: `linear-gradient(${theme.angle}deg, ${theme.stops.join(", ")})` }}>{on && <Check />}</span>
                      <small>{theme.label}</small>
                    </button>
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="dc-ap-h">Your own colours {PREMIUM_ON && <span className="dc-ap-pro"><Crown /> Premium</span>}</h3>
              <div className="dc-ap-mine">
                <label className="dc-ap-color"><input type="color" value={mine.a} onChange={(event) => tryMine({ ...mine, a: event.target.value })} aria-label="First colour" /><span>{mine.a}</span></label>
                <label className="dc-ap-color"><input type="color" value={mine.b} onChange={(event) => tryMine({ ...mine, b: event.target.value })} aria-label="Second colour" /><span>{mine.b}</span></label>
                <label className="dc-ap-angle">
                  <span>Angle {mine.angle}°</span>
                  <input type="range" min={0} max={360} step={5} value={mine.angle} onChange={(event) => tryMine({ ...mine, angle: Number(event.target.value) })} />
                </label>
                <button type="button" className={cn("g-btn", paid ? "g-btn-light" : "g-btn-dark")} onClick={() => (paid ? appearance.save(mine) : appearance.preview(mine))}>
                  {paid ? (same(saved, mine) ? "In use" : "Use these colours") : "Try them"}
                </button>
              </div>
            </section>
          </div>

          {trying && (paid ? (
            <div className="dc-ap-bar">
              <span>Trying <b>{lookLabel(trying)}</b>.</span>
              <button type="button" className="dc-ap-bar-btn" onClick={() => appearance.preview(null)}>Undo</button>
              <button type="button" className="dc-ap-bar-btn" data-main onClick={() => appearance.save(trying)}>Keep it</button>
            </div>
          ) : (
            <div className="dc-ap-bar">
              <span>Trying <b>{lookLabel(trying)}</b>. Premium keeps it; without it, it goes back when you close this.</span>
              <button type="button" className="dc-ap-bar-btn" onClick={() => appearance.preview(null)}>Undo</button>
              <Link to="/premium" className="dc-ap-bar-btn" data-main onClick={close}>Get Premium</Link>
            </div>
          ))}
        </div>
      </div>
    </OverlayPortal>
  );
}
