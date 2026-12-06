/**
 * Two editors for how things look, from screenshots of another bot's pages hesis sent on 2026-11-26 (the
 * arrangement only; words, colours and the drawings are rival's):
 *
 *   GreetCardDesigner  New members → Welcome / Goodbye / Boosts → Picture card. The card is drawn by the bot
 *                      itself (POST guilds/:id/greetcard/preview, the same code that posts it), so the preview
 *                      is the real picture with your own avatar. Saved with PUT guilds/:id/greetcard.
 *   BotProfilePage     Customization → Bot profile. rival's nickname, picture, banner, bio, pronouns and name
 *                      colour in this server (GET/POST guilds/:id/botprofile, pictures through /botprofile/upload),
 *                      with its profile drawn the way Discord shows it.
 *
 * The bot checks everything (lengths, picture types, the Premium extra for card styles); the page only mirrors
 * the limits it sends back.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Crown, ImageUp, Loader2, RotateCcw, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";
import { botApi } from "@/lib/bot-api";
import { Panel, Row, SectionLabel, Toggle } from "@/components/g";
import { Loading, PageHead, Problem, SaveFoot, SlideField } from "./kit";
import { readFile } from "./server-settings";

const HEX = /^#?[0-9a-f]{6}$/i;
const hexOf = (v: string) => (HEX.test(v.trim()) ? `#${v.trim().replace("#", "").toLowerCase()}` : null);
/** The cat's colours (styles.css --cat-*), offered first. */
const SWATCHES = ["#c99bb0", "#c8465c", "#f2df7a", "#f6ead8", "#5a444e", "#9da0a7", "#5865f2", "#57f287", "#ffffff"];

function Colour({ value, onChange, fallback, label, swatches = SWATCHES, disabled }: { value: string; onChange: (v: string) => void; fallback: string; label: string; swatches?: string[]; disabled?: boolean }) {
  const shown = hexOf(value);
  return (
    <div className="lk-colour" data-off={disabled || undefined}>
      <div className="gd-colour">
        <label className="gd-swatch" style={{ "--sw": shown ?? "transparent" } as CSSProperties} data-none={!shown || undefined}>
          <input type="color" aria-label={label} value={shown ?? fallback} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
        </label>
        <input className="g-input gd-hex" maxLength={7} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} placeholder={fallback} aria-label={`${label} as hex`} />
        {value && !disabled && <button type="button" className="g-icon-btn" aria-label="Back to the default" title="Back to the default" onClick={() => onChange("")}><X /></button>}
      </div>
      <div className="lk-swatches">{swatches.map((c) => <button key={c} type="button" disabled={disabled} className="lk-sw" data-on={shown === c || undefined} style={{ background: c }} aria-label={`Use ${c}`} onClick={() => onChange(c)} />)}</div>
    </div>
  );
}

/* ================================================================== picture card */

type Kind = "welcome" | "goodbye" | "boost";
type Card = { enabled: boolean; color: string | null; background: string | null; overlay: number; font: string; textColor: string | null; title: string | null; showCount: boolean; showIcon: boolean };
type CardData = { kind: Kind; card: Card; locked: boolean; fonts: { id: string; label: string }[] };
type Draft = { enabled: boolean; color: string; background: string; overlay: number; font: string; textColor: string; title: string; showCount: boolean; showIcon: boolean };

const toDraft = (c: Card): Draft => ({ enabled: c.enabled, color: c.color ?? "", background: c.background ?? "", overlay: c.overlay, font: c.font, textColor: c.textColor ?? "", title: c.title ?? "", showCount: c.showCount, showIcon: c.showIcon });
const toCard = (d: Draft): Card => ({ enabled: d.enabled, color: hexOf(d.color), background: d.background.trim() || null, overlay: d.overlay, font: d.font, textColor: hexOf(d.textColor), title: d.title.trim() || null, showCount: d.showCount, showIcon: d.showIcon });
const STYLE = ["color", "background", "overlay", "font", "textColor"] as const;
const TITLE: Record<Kind, string> = { welcome: "Welcome to", goodbye: "Goodbye from", boost: "Thanks for boosting" };

/** The bot's picture for a draft, asked for again a moment after the last change. */
function useCardPreview(guildId: string, kind: Kind, card: Card) {
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const asked = useRef(0);
  const json = JSON.stringify(card);
  useEffect(() => {
    const n = ++asked.current;
    setBusy(true);
    const timer = setTimeout(() => {
      botApi<{ image: string; backgroundLoaded: boolean | null }>(`guilds/${guildId}/greetcard/preview`, { method: "POST", body: { kind, card: JSON.parse(json) } })
        .then((r) => { if (n === asked.current) { setImage(r.image); setProblem(r.backgroundLoaded === false ? "rival couldn't load that background picture, so the card uses the server's banner or icon instead." : null); } })
        .catch((e: Error) => { if (n === asked.current) setProblem(e.message); })
        .finally(() => { if (n === asked.current) setBusy(false); });
    }, 450);
    return () => clearTimeout(timer);
  }, [guildId, kind, json]);
  return { image, busy, problem };
}

export function GreetCardDesigner({ guildId, kind }: { guildId: string; kind: Kind }) {
  const queryClient = useQueryClient();
  const key = ["greetcard", guildId, kind];
  const request = useQuery({ queryKey: key, queryFn: () => botApi<CardData>(`guilds/${guildId}/greetcard?kind=${kind}`), retry: false });
  const saved = useMemo(() => (request.data ? toDraft(request.data.card) : null), [request.data]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const x = draft ?? saved;
  const preview = useCardPreview(guildId, kind, x ? toCard(x) : toCard(toDraft({ enabled: true, color: null, background: null, overlay: 80, font: "sans", textColor: null, title: null, showCount: true, showIcon: true })));
  const save = useMutation({
    mutationFn: (card: Card) => botApi<CardData>(`guilds/${guildId}/greetcard`, { method: "PUT", body: { kind, card } }),
    onSuccess: (data) => { queryClient.setQueryData(key, data); setDraft(null); toast.success(data.card.enabled ? "Saved. New greetings come with this card." : "Saved. The picture card is off."); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (request.isPending || !x || !saved) return <Loading />;
  if (request.error) return <Problem error={request.error} onRetry={() => void request.refetch()} />;
  const data = request.data!;
  const set = (patch: Partial<Draft>) => setDraft({ ...x, ...patch });
  const now = toCard(x), before = toCard(saved);
  const dirty = JSON.stringify(now) !== JSON.stringify(before);
  const lockedChange = data.locked && STYLE.some((k) => JSON.stringify(now[k]) !== JSON.stringify(before[k]));
  const problems: string[] = [];
  if (x.color.trim() && !hexOf(x.color)) problems.push("The accent colour must look like #c99bb0.");
  if (x.textColor.trim() && !hexOf(x.textColor)) problems.push("The text colour must look like #ffffff.");
  if (x.background.trim() && !/^https:\/\/\S+$/i.test(x.background.trim())) problems.push("The background must be an https:// link to a picture.");
  const Plus = () => (data.locked ? <span className="lk-plus"><Crown aria-hidden /> Premium</span> : null);

  return (
    <div className="gd lk">
      <div className="gd-edit">
        <Panel>
          <Row title="Send a picture card" desc={`A picture with their avatar and the server's name, under the ${kind === "boost" ? "boost" : kind} message.`}><Toggle on={x.enabled} onChange={(v) => set({ enabled: v })} label="Send a picture card" /></Row>
        </Panel>
        <SectionLabel>Words</SectionLabel>
        <Panel>
          <Row stack title="Title" desc="The small words above the server's name. {server} becomes its name. Empty uses rival's.">
            <input className="g-input" maxLength={40} value={x.title} onChange={(e) => set({ title: e.target.value })} placeholder={TITLE[kind]} />
          </Row>
          <Row stack title={<>Font <Plus /></>} desc="For every word on the card.">
            <div className="lk-fonts" role="radiogroup" aria-label="Font">
              {data.fonts.map((f) => <button key={f.id} type="button" role="radio" aria-checked={x.font === f.id} className="lk-font" data-on={x.font === f.id || undefined} data-font={f.id} onClick={() => set({ font: f.id })}>{f.label}</button>)}
            </div>
          </Row>
          <Row stack title={<>Text colour <Plus /></>} desc="The server's name and the member's name. Empty is white."><Colour value={x.textColor} onChange={(v) => set({ textColor: v })} fallback="#ffffff" label="Text colour" /></Row>
        </Panel>
        <SectionLabel>Colours</SectionLabel>
        <Panel>
          <Row stack title={<>Accent colour <Plus /></>} desc="The fade from the right and the tile behind the server's icon."><Colour value={x.color} onChange={(v) => set({ color: v })} fallback="#9da0a7" label="Accent colour" /></Row>
          <Row stack title={<>Colour overlay <Plus /></>} desc="How strongly the fade covers the background. 80 is rival's own."><SlideField value={x.overlay} onChange={(v) => set({ overlay: v ?? 80 })} min={0} max={100} unit="%" /></Row>
          <Row stack title={<>Background <Plus /></>} desc="An https:// link to a wide picture. Empty uses the server's banner, or its icon blurred.">
            <input className="g-input" inputMode="url" maxLength={500} value={x.background} onChange={(e) => set({ background: e.target.value })} placeholder="https://…" />
          </Row>
        </Panel>
        <SectionLabel>On the card</SectionLabel>
        <Panel>
          <Row title="Member number" desc={kind === "boost" ? "The boost count pill." : "The \"MEMBER #1,234\" pill."}><Toggle on={x.showCount} onChange={(v) => set({ showCount: v })} label="Member number" /></Row>
          <Row title="Server icon" desc="The server's icon in a tile, top right."><Toggle on={x.showIcon} onChange={(v) => set({ showIcon: v })} label="Server icon" /></Row>
        </Panel>
        {problems.length > 0 && <div className="gd-problems">{problems.map((p) => <p key={p}>{p}</p>)}</div>}
        {lockedChange && <div className="lk-locked"><Crown aria-hidden /><p>Fonts, colours, the overlay and the background are a Premium extra in this server. Try them here as much as you like; saving them needs <a href="/premium">Premium</a>. The title and the switches are free.</p></div>}
        <Panel className="mt-5">
          <SaveFoot dirty={dirty} saving={save.isPending} onDiscard={() => setDraft(null)} onSave={() => { if (problems.length) { toast.error(problems[0]!); return; } save.mutate(now); }} />
        </Panel>
      </div>
      <div className="gd-side">
        <div className="gd-side-head"><SectionLabel>Preview</SectionLabel>{preview.busy && <Loader2 className="lk-spin" aria-label="Drawing" />}</div>
        <div className="lk-card" data-busy={preview.busy || undefined}>
          {preview.image ? <img src={preview.image} alt="How the picture card will look" /> : <div className="lk-card-wait" />}
        </div>
        {preview.problem && <p className="gd-note lk-warn">{preview.problem}</p>}
        <p className="gd-note">Drawn by rival with your own avatar, exactly as it will post it{x.enabled ? "" : " once the card is on"}.</p>
      </div>
    </div>
  );
}

/* ================================================================== bot profile */

type Profile = {
  me: { id: string; username: string; name: string; avatar: string; banner: string | null };
  here: { nick: string | null; avatar: string | null; banner: string | null; bio: string | null; pronouns: string | null };
  colour: { primary: string | null; secondary: string | null; tertiary: string | null } | null;
  overriding: { name: string; colour: string } | null;
  gradients: boolean;
  presets: { id: string; colours: (string | null)[] }[];
  can: { nick: boolean; roles: boolean };
  limits: { nick: number; bio: number; pronouns: number; picture: number };
  note?: string | null;
};

function ProfileCard({ p, draft }: { p: Profile; draft: { nick: string; bio: string; pronouns: string } }) {
  const c = p.overriding ? { primary: p.overriding.colour, secondary: null, tertiary: null } : p.colour;
  const nameStyle: CSSProperties | undefined = c?.primary && c.secondary
    ? { backgroundImage: `linear-gradient(90deg, ${[c.primary, c.secondary, c.tertiary].filter(Boolean).join(", ")})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }
    : c?.primary ? { color: c.primary } : undefined;
  const banner = p.here.banner ?? p.me.banner;
  return (
    <div className="lk-prof" role="img" aria-label="rival's profile in this server, as Discord shows it">
      <div className="lk-prof-banner" style={banner ? { backgroundImage: `url(${banner})` } : { background: c?.primary ?? "#3d2f35" }} />
      <div className="lk-prof-av"><img src={p.here.avatar ?? p.me.avatar} alt="" /><i aria-hidden /></div>
      <div className="lk-prof-body">
        <div className="lk-prof-name" style={nameStyle}>{draft.nick.trim() || p.me.name}</div>
        <div className="lk-prof-user"><span>{p.me.username}</span><b className="lk-app">APP</b>{draft.pronouns.trim() && <span className="lk-pron">· {draft.pronouns.trim()}</span>}</div>
        {draft.bio.trim() && <p className="lk-prof-bio">{draft.bio.trim()}</p>}
      </div>
    </div>
  );
}

export function BotProfilePage({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const key = ["botprofile", id];
  const request = useQuery({ queryKey: key, queryFn: () => botApi<Profile>(`guilds/${id}/botprofile`), retry: false });
  const [nick, setNick] = useState<string | null>(null);
  const [bio, setBio] = useState<string | null>(null);
  const [pronouns, setPronouns] = useState<string | null>(null);
  const [c1, setC1] = useState("");
  const [c2, setC2] = useState("");
  const change = useMutation({
    mutationFn: ({ body, upload }: { body: Record<string, unknown>; upload?: boolean; done?: string }) => botApi<Profile>(`guilds/${id}/botprofile${upload ? "/upload" : ""}`, { method: "POST", body }),
    onSuccess: (data, vars) => { queryClient.setQueryData(key, data); toast.success(data.note || vars.done || "Saved. It shows in Discord now."); },
    onError: (e: Error) => toast.error(e.message),
  });
  const pick = (op: "avatar" | "banner") => async (file: File | undefined) => {
    if (!file) return;
    if (file.size > (request.data?.limits.picture ?? 1_000_000)) { toast.error("Pick a picture under 1 MB."); return; }
    const image = await readFile(file).catch(() => null);
    if (image) change.mutate({ body: { op, image }, upload: true, done: op === "avatar" ? "New picture saved." : "New banner saved." });
  };

  if (request.isPending) return <><PageHead title="Bot profile" /><Loading /></>;
  if (request.error) return <><PageHead title="Bot profile" /><Problem error={request.error} onRetry={() => void request.refetch()} /></>;
  const p = request.data;
  const d = { nick: nick ?? p.here.nick ?? "", bio: bio ?? p.here.bio ?? "", pronouns: pronouns ?? p.here.pronouns ?? "" };
  const busy = change.isPending;
  const field = (label: string, value: string, set: (v: string) => void, max: number, op: string, k: string, placeholder: string, long = false, extra?: ReactNode) => {
    const before = (p.here as Record<string, string | null>)[k] ?? "";
    const dirty = value !== before;
    return (
      <Row stack title={label} desc={extra}>
        {long ? <textarea className="g-area" maxLength={max} value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} /> : <input className="g-input" maxLength={max} value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} />}
        <div className="lk-field-foot">
          <span className="lk-count">{value.length}/{max}</span>
          {before && <button type="button" className="g-btn g-btn-dark g-btn-sm" disabled={busy} onClick={() => { set(""); change.mutate({ body: { op, [k]: "" }, done: "Back to rival's own." }); }}><RotateCcw /> Reset</button>}
          <button type="button" className="g-btn g-btn-blurple g-btn-sm" disabled={!dirty || busy} onClick={() => change.mutate({ body: { op, [k]: value } })}>Save</button>
        </div>
      </Row>
    );
  };

  return (
    <div>
      <PageHead title="Bot profile" desc="How rival looks in this server: its name, picture, banner, bio and name colour. Other servers keep rival's own." />
      <div className="gd lk">
        <div className="gd-edit">
          <SectionLabel>Name</SectionLabel>
          <Panel>
            {field("Nickname", d.nick, setNick, p.limits.nick, "nick", "nick", p.me.name, false, p.can.nick ? "What rival is called here." : "rival needs Change Nickname for this.")}
            {field("Pronouns", d.pronouns, setPronouns, p.limits.pronouns, "pronouns", "pronouns", "it/its", false, "Discord documents pronouns for people; on a bot it may not show them.")}
          </Panel>
          <SectionLabel>Pictures</SectionLabel>
          <Panel>
            {(["avatar", "banner"] as const).map((op) => (
              <Row key={op} title={op === "avatar" ? "Profile picture" : "Banner"} desc={`${op === "avatar" ? "Square works best" : "Wide works best"}. PNG, JPG, GIF or WebP under 1 MB.${p.here[op] ? "" : " Using rival's own."}`}>
                <div className="lk-pic-btns">
                  {p.here[op] && <button type="button" className="g-icon-btn" disabled={busy} aria-label={`Remove the ${op}`} title="Back to rival's own" onClick={() => change.mutate({ body: { op, image: "" }, upload: true, done: "Back to rival's own." })}><Trash2 /></button>}
                  <label className="g-btn g-btn-dark g-btn-sm lk-upload" data-off={busy || undefined}>
                    <ImageUp /> Upload
                    <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" disabled={busy} onChange={(e) => { void pick(op)(e.target.files?.[0]); e.target.value = ""; }} />
                  </label>
                </div>
              </Row>
            ))}
          </Panel>
          <SectionLabel>About me</SectionLabel>
          <Panel>{field("Bio", d.bio, setBio, p.limits.bio, "bio", "bio", "What rival says about itself here.", true)}</Panel>
          <SectionLabel>Name colour</SectionLabel>
          <Panel>
            <Row stack title="Colour" desc={p.can.roles ? "rival colours its name with a role called \"rival colour\", just under its own." : "rival needs Manage Roles to colour its name."}>
              <Colour value={c1} onChange={setC1} fallback={p.colour?.primary ?? "#c99bb0"} label="Name colour" disabled={!p.can.roles} />
            </Row>
            {p.gradients && (
              <Row stack title="Second colour" desc="Makes the name a gradient. This server has Discord's role styles.">
                <Colour value={c2} onChange={setC2} fallback="#f2df7a" label="Second colour" disabled={!p.can.roles} />
              </Row>
            )}
            {p.gradients && (
              <Row stack title="Styles" desc="Discord's holographic style and rival's gradients.">
                <div className="lk-presets">
                  {p.presets.map((s) => (
                    <button key={s.id} type="button" className="lk-preset" disabled={busy || !p.can.roles} onClick={() => change.mutate({ body: { op: "colour", colour: s.id } })}>
                      <span style={{ backgroundImage: `linear-gradient(90deg, ${s.colours.filter(Boolean).join(", ")})` }} />{s.id}
                    </button>
                  ))}
                </div>
              </Row>
            )}
            {p.overriding && <p className="lk-over">Your role <b>{p.overriding.name}</b> has its own colour and sits above, so Discord shows that one. Set it to no colour in Server Settings → Roles to see rival&rsquo;s.</p>}
            <div className="g-foot">
              {p.colour ? <button type="button" className="g-btn g-btn-dark g-btn-sm" disabled={busy} onClick={() => change.mutate({ body: { op: "colour", clear: true }, done: "Name colour removed." })}>Remove colour</button> : <span className="g-foot-note">No colour yet.</span>}
              <button type="button" className="g-btn g-btn-blurple" disabled={busy || !hexOf(c1) || (c2.trim() !== "" && !hexOf(c2))} onClick={() => change.mutate({ body: { op: "colour", colour: hexOf(c1), ...(hexOf(c2) ? { colour2: hexOf(c2) } : {}) } })}>Use this colour</button>
            </div>
          </Panel>
          <Panel className="mt-5">
            <Row title="Put everything back" desc="rival's own name, picture, banner, bio and colour here.">
              <button type="button" className="g-btn g-btn-dark g-btn-sm" disabled={busy} onClick={() => { if (window.confirm("Put rival's profile in this server back to its own?")) { setNick(null); setBio(null); setPronouns(null); change.mutate({ body: { op: "reset" }, done: "rival looks like itself again here." }); } }}><RotateCcw /> Reset</button>
            </Row>
          </Panel>
          <p className="gd-note">rival&rsquo;s status and what it is playing are the same in every server: Discord gives a bot one presence, not one per server.</p>
        </div>
        <div className="gd-side">
          <div className="gd-side-head"><SectionLabel>Preview</SectionLabel>{busy && <Loader2 className="lk-spin" aria-label="Saving" />}</div>
          <ProfileCard p={p} draft={d} />
          <p className="gd-note">Your nickname, pronouns and bio show here as you type; pictures and colours once saved.</p>
        </div>
      </div>
    </div>
  );
}
