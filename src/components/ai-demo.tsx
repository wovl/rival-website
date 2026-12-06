// The AI section's demo on the homepage (hesis, 20:09 on 2026-11-26: "add an animation of the command in the
// website like the others, in the middle of the homepage … a whole 3 animations for all ai commands"). It is
// the hero demo's stage (Demo in hero-demo.tsx) playing scenes of its own: asking a question, picking a model
// in /ai models (hesis, 18:31 on 2026-11-27: "add that to the ai animation", after every free NavyAI model went
// into the menu for everyone), linking your own key, and the website builder with its thinking pills.
//
// As in the hero demo, everything drawn copies what the bot sends, word for word and in order: the answer
// card and its Reply box (the bot's modules/ai/ui.js, jobs.js and rich.js), the models panel (modules/ai/models.js
// with core/aimodels.js on AI_PLAN=free: page 1 of the menu, the company order and model counts), the key panel and its form
// (modules/ai/keys.js), and the builder's step cards, private views and finished card (modules/ai/build.js).
// If one changes in the bot, change it here too. What is an example and not the bot's own wording: the two
// questions and their answers, the key's last four characters, and the site being built ("Emberfall", from
// the command's own example in the bot). The map is a picture the bot drew for that question
// (public/images/showcase/ai-map-england.webp, from its core/aimap.js); redraw it if the bot's maps change.
//
// The model logos are from the simple-icons package, like the platform logos, and stand beside a model's
// name the way the bot puts them there. No real key or anything shaped like one is ever shown: the form
// shows dots.
//
// The voice is twelve clips in public/audio/demo (ask-0.mp3 … build-2.mp3, models-0.mp3 … models-2.mp3), made the same way as the hero
// demo's (Kokoro, voice "af_heart") from the `say` lines below: change a line and its clip must be made again.
import { FileCode2 } from "lucide-react";
import type { ReactNode } from "react";
import { siClaude, siDeepseek, siGooglegemini, type SimpleIcon } from "simple-icons";
import { Btn, Demo, E, Msg, Only, Sel, press, typing, type Frame, type Scene } from "@/components/hero-demo";

/* ------------------------------------------------------------------ pieces */

/** A model's company logo, as the bot shows it beside the model's name. */
const Logo = ({ icon }: { icon: SimpleIcon }) => (
  <svg className="dm-logo" viewBox="0 0 24 24" style={{ fill: `#${icon.hex}` }} aria-hidden><path d={icon.path} /></svg>
);
/** The bot's own spinner. */
const Spin = () => <img className="dm-e dm-spin" src="/images/icons/bot/loading.gif" alt="" decoding="async" />;
/** Discord's small grey line (`-#`). */
const Small = ({ children, className }: { children: ReactNode; className?: string }) => <p className={`dm-small${className ? ` ${className}` : ""}`}>{children}</p>;
/** A form Discord opens over the chat. */
function Form({ title, label, action = "Submit", children }: { title: string; label: string; action?: string; children: ReactNode }) {
  return (
    <div className="dm-msg dm-form">
      <h4>{title}</h4>
      <p className="dm-form-label">{label} <i>*</i></p>
      {children}
      <div className="dm-form-foot"><span>Cancel</span><Btn tone="blue" t="submit">{action}</Btn></div>
    </div>
  );
}
/** A dropdown's open list, with a model's logo on each line. */
function Models({ items }: { items: { t?: string; icon: SimpleIcon; label: string; id: string; on?: boolean }[] }) {
  return (
    <span className="dm-opts">
      {items.map((item) => (
        <span key={item.id} className="dm-opt" data-t={item.t} data-on={item.on || undefined}>
          <Logo icon={item.icon} />
          <span><b>{item.label}</b><small>{item.id}</small></span>
        </span>
      ))}
    </span>
  );
}
/** Letters appearing one at a time in a form: `log` counts them. */
const writing = (text: string): Frame[] => Array.from(text, (_, i): Frame => [{ log: i + 1 }, 34 + (i % 3) * 9]);

const GEMINI = "Gemini 3 Flash Preview";
const CLAUDE = "Claude Sonnet 5.5";

/* ------------------------------------------------------------------ ask */

const ASK = "Where is England?";
const FOLLOW = "And what's its capital?";
/** The small print under an answer: logo and model, today's count, the notice, and the Premium line. */
const AskFoot = ({ used }: { used: number }) => (
  <Small><Logo icon={siGooglegemini} /> {GEMINI} • Unlimited • Results are AI generated</Small>
);
const Thinking = ({ icon, model }: { icon: SimpleIcon; model: string }) => (
  <div className="dm-box"><p><Spin /> <Logo icon={icon} /> <b>{model}</b> is thinking…</p></div>
);

/* ------------------------------------------------------------------ models */

const PICK = "deepseek-v4-pro";
const PICKED = "DeepSeek V4 Pro";
const MOUNTAIN = "What's the tallest mountain?";
/** Page 1 of the menu on the free plan: each company's dropdown and how many free models it has. */
const COMPANIES: [string, number][] = [["OpenAI", 2], ["Google", 11], ["xAI", 1], ["DeepSeek", 9]];
/** The first of DeepSeek's free models, in the menu's order. */
const DEEPSEEK = ["deepseek-v4.1-flash", "deepseek-v4.1-flash-1017", PICK, "deepseek-v4-pro-0813", "deepseek-v4-flash"];

/* ------------------------------------------------------------------ build */

const IDEA = "a landing page for my Minecraft server called Emberfall";
type Step = { doing?: [string, string]; verb: string; thing: string; suffix?: string; lead?: "model" | "shot"; t?: string };
/** The builder's steps, in the order the bot posts them. A step with `doing` is first shown still at work. */
const STEPS: Step[] = [
  { lead: "model", verb: `${CLAUDE} is building`, thing: IDEA },
  { doing: ["Thinking about", "your site"], verb: "Thought", thing: "A warm, dark page that gets people to the server address fast" },
  { verb: "Planned", thing: "3 files", suffix: "Emberfall" },
  { doing: ["Creating", "index.html"], verb: "Created", thing: "index.html", suffix: "96 lines" },
  { doing: ["Creating", "styles.css"], verb: "Created", thing: "styles.css", suffix: "148 lines" },
  { doing: ["Creating", "script.js"], verb: "Created", thing: "script.js", suffix: "21 lines" },
  { doing: ["Taking", "a screenshot"], verb: "Took", thing: "a screenshot", lead: "shot" },
  { doing: ["Checking", "the layout"], verb: "Checked", thing: "the layout", suffix: "1 fix" },
  { verb: "Edited", thing: "styles.css", t: "edit" },
  { doing: ["Taking", "another screenshot"], verb: "Took", thing: "another screenshot", lead: "shot" },
];

/** The site being built, as its screenshot: drawn here, since it is only an example of what a model might make. */
function Site({ small }: { small?: boolean }) {
  if (small) return <i className="dm-site-thumb" aria-hidden><i /><i /></i>;
  return (
    <div className="dm-site" data-t="site">
      <div className="dm-site-nav"><b>Emberfall</b><span>Features</span><span>Map</span><span>Rules</span></div>
      <div className="dm-site-hero">
        <small>Survival · 1.21</small>
        <strong>A warmer place to build.</strong>
        <span>A small survival server with a live map, weekly events and no pay-to-win.</span>
        <div><em>play.emberfall.net</em><i>Copy address</i></div>
      </div>
      <div className="dm-site-cards"><i /><i /><i /></div>
    </div>
  );
}
/** One step: a thin card with one small line, and under it the thought bubble (or, on a screenshot, the menu). */
function StepCard({ step, working }: { step: Step; working: boolean }) {
  const [verb, thing] = working && step.doing ? step.doing : [step.verb, step.thing];
  const shot = step.lead === "shot" && !working;
  return (
    <div className="dm-box dm-step">
      <Small>
        {working ? <Spin /> : step.lead === "model" ? <Logo icon={siClaude} /> : shot ? <Site small /> : null}
        {(working || step.lead) && " "}{verb} <b>{thing}</b>{working ? "…" : step.suffix ? ` · ${step.suffix}` : ""}
      </Small>
      {!working && step.lead !== "model" && (shot
        ? <Sel hint>See more</Sel>
        : <div className="dm-btns"><Btn icon="think" {...(step.t ? { t: step.t } : {})} /></div>)}
    </div>
  );
}

/* ------------------------------------------------------------------ the three scenes */

const AI_SCENES: Scene[] = [
  {
    id: "ask",
    label: "Ask",
    say: [
      "Ask rival anything. When a map or a picture helps, the answer comes with one, and buttons to open the place.",
      "Press Reply to keep going. rival opens a small box for your next question.",
      "It remembers what you were talking about, so a follow-up needs no explaining. You can reply up to three times.",
    ],
    marks: {
      maps: { at: "maps", place: "above", label: "Opens the place" },
      again: { at: "again", place: "right", label: "Two more to go" },
    },
    beats: [
      [[{ ps: 0 }, 500], ...typing(`/ai ask ${ASK}`), [{ typed: "", enter: false, posted: true }, 1500], [{ n: 1 }, 1900], [{ ps: 1 }, 1300], [{ marks: ["maps"] }, 2400]],
      [
        [{ marks: [] }, 200], ...press("reply"), [{ down: false, tap: null, side: "config" }, 1000],
        ...writing(FOLLOW), [{}, 350], ...press("submit"), [{ down: false, tap: null }, 450],
      ],
      [[{ side: "panel", v: 1, ps: 1 }, 1500], [{ cfg: 1 }, 1200], [{ marks: ["again"] }, 3800]],
    ],
    panel: (view) => (
      <>
        <Msg used="/ai ask">
          {view.n === 0 ? <Thinking icon={siGooglegemini} model={GEMINI} /> : (
            <>
              <div className="dm-box">
                <h4 className="dm-h2">{ASK}</h4>
                <p>England is a country in north-west Europe, the largest of the four that make up the United Kingdom. It shares the island of Great Britain with Scotland to the north and Wales to the west.</p>
                <img className="dm-media" src="/images/showcase/ai-map-england.webp" width={960} height={540} alt="" decoding="async" draggable={false} />
                <Small><E n="gi_pin" /> <b>England</b> · United Kingdom · 52.61°N 1.40°W</Small>
                <div className="dm-btns"><Btn link>Google Maps</Btn><Btn link t="maps">Apple Maps</Btn></div>
                <hr />
                <AskFoot used={3} />
              </div>
              {/* Answered once, the button greys out, as the bot does it. */}
              <div className="dm-btns dm-under"><Btn t="reply" off={view.cfg === 1}>Reply 1/3</Btn></div>
            </>
          )}
        </Msg>
        {view.v === 1 && (
          <div className="dm-msg">
            {view.cfg === 0 ? <Thinking icon={siGooglegemini} model={GEMINI} /> : (
              <>
                <div className="dm-box">
                  <h4 className="dm-h2">{FOLLOW}</h4>
                  <p>London, on the River Thames. It is the capital of the United Kingdom as well.</p>
                  <AskFoot used={4} />
                </div>
                <div className="dm-btns dm-under"><Btn t="again">Reply 2/3</Btn></div>
              </>
            )}
          </div>
        )}
      </>
    ),
    config: (view) => (
      <Form title="Reply 1/3" label="Your reply">
        <p className="dm-field dm-field-tall">{FOLLOW.slice(0, view.log)}<i className="hz-caret" /></p>
      </Form>
    ),
  },
  {
    id: "models",
    label: "Pick a model",
    say: [
      "Pick which AI answers you. Every model in the menu is free, from Google, OpenAI, DeepSeek, Mistral and more.",
      "Open a company's menu and choose a model. Anyone can pick any of them, and it's saved just for you.",
      "Now when you ask, your model answers, with its name and logo under the reply.",
    ],
    marks: {
      free: { at: "free", place: "below", label: "Free for everyone" },
      saved: { at: "saved", place: "right", label: "Saved for you" },
      foot: { at: "foot", place: "above", label: "Your model" },
    },
    beats: [
      [[{ ps: 0 }, 500], ...typing("/ai models"), [{ typed: "", enter: false, posted: true }, 1600], [{ marks: ["free"] }, 2800]],
      [
        [{ marks: [], ps: 0.6 }, 700], ...press("deepseek"), [{ down: false, sel: 1 }, 900], [{ tap: "pick" }, 750], [{ down: true }, 190],
        [{ down: false, sel: 0, cfg: 1, tap: null }, 900], [{ marks: ["saved"] }, 2600],
      ],
      [
        [{ marks: [] }, 300], ...typing(`/ai ask ${MOUNTAIN}`), [{ typed: "", enter: false, v: 1, n: 0, ps: 1 }, 1700],
        [{ n: 1 }, 1200], [{ marks: ["foot"] }, 3200],
      ],
    ],
    panel: (view) => (
      <>
        <Msg used="/ai models">
          <div className="dm-box">
            <h4 className="dm-h2"><E n="sparkle2" /> AI models</h4>
            <p><E n="chat" /> <b>Text:</b> {view.cfg ? <code key="picked" className="dm-fresh" data-t="saved">{PICK}</code> : "bot default"}&ensp; <E n="image" /> <b>Images:</b> bot default</p>
            <p>Pick a model from any company. A text model is used by <code>/ai ask</code>, <code>summarize</code>, <code>explain</code>, <code>rewrite</code> and when you mention me; an image model is used by <code>/ai image</code>.</p>
            <Small className="dm-gap"><span data-t="free">Every model here is free on NavyAI (73 models).</span></Small>
            <Small>Page 1 of 5 · OpenAI, Google, xAI, DeepSeek</Small>
            <Small>Voice, transcription, embedding and moderation models (16) are not listed: they cannot chat.</Small>
            <hr />
            {COMPANIES.map(([company, count]) => {
              const deep = company === "DeepSeek";
              return (
                <span key={company} className="contents">
                  <Sel {...(deep ? { t: "deepseek" } : {})} open={deep && view.sel === 1} hint={!(deep && view.cfg)}>
                    {deep && view.cfg ? `DeepSeek: ${PICK}` : `${company} · ${count} model${count === 1 ? "" : "s"}`}
                  </Sel>
                  {deep && view.sel === 1 && (
                    <span className="dm-opts">
                      {DEEPSEEK.map((id) => (
                        <span key={id} className="dm-opt" data-t={id === PICK ? "pick" : undefined}>
                          <Logo icon={siDeepseek} />
                          <span><b>{id}</b><small>Text model</small></span>
                        </span>
                      ))}
                    </span>
                  )}
                </span>
              );
            })}
            <div className="dm-btns"><Btn icon="back" off>Previous</Btn><Btn icon="next">Next</Btn><Btn icon="reset" tone="red" off={!view.cfg}>Reset to default</Btn></div>
          </div>
        </Msg>
        {view.v === 1 && (
          <Msg used="/ai ask">
            {view.n === 0 ? <Thinking icon={siDeepseek} model={PICKED} /> : (
              <>
                <div className="dm-box">
                  <h4 className="dm-h2">{MOUNTAIN}</h4>
                  <p>Mount Everest, on the border of Nepal and China. Its summit is 8,849 metres above sea level.</p>
                  <hr />
                  <Small><span data-t="foot"><Logo icon={siDeepseek} /> {PICKED}</span> • Unlimited • Results are AI generated</Small>
                </div>
                <div className="dm-btns dm-under"><Btn>Reply 1/3</Btn></div>
              </>
            )}
          </Msg>
        )}
      </>
    ),
    config: () => null,
  },
  {
    id: "key",
    label: "Your own key",
    say: [
      "Have your own Claude, OpenAI or Gemini account? Link its key, and rival answers you with your model.",
      "The key goes into a private box. rival stores it encrypted, and never shows it again.",
      "rival works out whose key it is and lists your models. Pick one, and it answers with its name and logo.",
    ],
    marks: {
      link: { at: "link", place: "right", label: "Opens a private box" },
      found: { at: "found", place: "right", label: "Found from the key" },
    },
    beats: [
      [[{ ps: 0 }, 500], ...typing("/ai key"), [{ typed: "", enter: false, posted: true }, 1700], [{ ps: 1 }, 1200], [{ marks: ["link"] }, 2600]],
      [[{ marks: [] }, 200], ...press("link"), [{ down: false, tap: null, side: "config" }, 1300], [{ log: 1 }, 1500], ...press("submit"), [{ down: false, tap: null }, 450]],
      [
        [{ side: "panel", v: 1, ps: 0 }, 1500], [{ marks: ["found"] }, 2300], [{ marks: [], ps: 1 }, 700],
        ...press("model"), [{ down: false, sel: 1 }, 800], [{ tap: "opus" }, 700], [{ down: true }, 190], [{ down: false, sel: 0, cfg: 1, tap: null }, 2800],
      ],
    ],
    panel: (view) => {
      const model = view.cfg ? "Claude Opus 5.5" : CLAUDE;
      return (
        <Msg used="/ai key" only>
          {view.v === 0 ? (
            <div className="dm-box">
              <h4 className="dm-h2"><E n="sparkle2" /> Your own AI key</h4>
              <p>Link a key from your own AI account and <code>/ai ask</code> answers with your model, with its company&rsquo;s logo. <code>/ai build</code> uses it to build you a website, step by step.</p>
              <p className="dm-gap">Works with <b>Claude</b> (Anthropic), <b>OpenAI</b>, <b>Gemini</b> (Google), <b>Grok</b> (xAI), <b>Groq</b>, <b>OpenRouter</b>, <b>DeepSeek</b> and <b>Mistral</b>. rival works out which from the key.</p>
              <hr />
              <Small>The key goes in a private form, is stored encrypted, is only ever sent to its own provider, and is never shown again (only its last four characters). Requests use your account and your credit. Remove it any time.</Small>
              <div className="dm-btns"><Btn icon="sparkle2" tone="blue" t="link">Link a key</Btn></div>
            </div>
          ) : (
            <div className="dm-box dm-new">
              <Small><E n="check2" /> {view.cfg ? "Now answering with Claude Opus 5.5." : "Linked. Anthropic lists 3 models for your key."}</Small>
              <div className="dm-sec dm-gap">
                <div className="min-w-0">
                  <h4 className="dm-h2"><span className="dm-h2-in" data-t="found"><Logo icon={siClaude} /> Anthropic</span></h4>
                  <p>Key ending in <code>x4Qd</code> • answering with <b key={model} className={view.cfg ? "dm-fresh" : undefined}>{model}</b></p>
                </div>
                <Btn tone="green">On</Btn>
              </div>
              <Small className="dm-gap"><code>/ai ask</code> and <code>/ai build</code> use your key. It doesn&rsquo;t count against rival&rsquo;s daily AI limit.</Small>
              <Sel t="model" open={view.sel === 1}><Logo icon={siClaude} /> {model}</Sel>
              {view.sel === 1 && (
                <Models items={[
                  { icon: siClaude, label: "Claude Sonnet 5.5", id: "claude-sonnet-5-5", on: true },
                  { t: "opus", icon: siClaude, label: "Claude Opus 5.5", id: "claude-opus-5-5" },
                  { icon: siClaude, label: "Claude Haiku 5.5", id: "claude-haiku-5-5" },
                ]} />
              )}
              <hr />
              <div className="dm-btns"><Btn icon="reset">Replace key</Btn><Btn tone="red">Remove key</Btn></div>
            </div>
          )}
        </Msg>
      );
    },
    config: (view) => (
      <Form title="Link your AI key" label="API key">
        {view.log === 0
          ? <p className="dm-field dm-field-hint"><i className="hz-caret" />sk-ant-…, sk-…, AIza…, xai-…, gsk_…</p>
          : <p className="dm-field dm-field-key" aria-label="A key, hidden">sk-ant-<span>••••••••••••••••••••••••</span><i className="hz-caret" /></p>}
      </Form>
    ),
  },
  {
    id: "build",
    label: "Build a site",
    say: [
      "Tell rival what site you want. Your own model plans it, writes each file and checks its work, one step at a time.",
      "Every step has a thought bubble. Press it to see the thinking, the code or the change. Only you can see it.",
      "You get the finished site as files, with a screenshot, and the whole thing in one file you can open straight away.",
    ],
    marks: {
      think: { at: "edit", place: "right", label: "See what it changed" },
      whole: { at: "whole", place: "right", label: "The whole site" },
    },
    beats: [
      [
        [{}, 500], ...typing(`/ai build ${IDEA}`), [{ typed: "", enter: false, posted: true, log: 1 }, 750],
        [{ log: 2, n: 2 }, 1150], [{ n: 0 }, 550], [{ log: 3 }, 650],
        [{ log: 4, n: 4 }, 950], [{ n: 0 }, 350], [{ log: 5, n: 5 }, 800], [{ n: 0 }, 300], [{ log: 6, n: 6 }, 650], [{ n: 0 }, 300],
        [{ log: 7, n: 7 }, 950], [{ n: 0 }, 650],
        [{ log: 8, n: 8 }, 900], [{ log: 9 }, 650], [{ n: 0 }, 500], [{ marks: ["think"] }, 2400],
      ],
      [[{ marks: [] }, 200], ...press("edit"), [{ down: false, tap: null, side: "config" }, 4200]],
      // The finished card is taller than the stage: its top (the screenshot) is shown first, then its files.
      [[{ side: "panel", log: 10, n: 10 }, 1500], [{ n: 0 }, 700], [{ v: 1, ps: 0.75 }, 2600], [{ ps: 1 }, 1300], [{ marks: ["whole"] }, 3000]],
    ],
    panel: (view) => (
      <>
        <Msg used="/ai build">
          <div className="dm-steps">
            {STEPS.slice(0, view.log).map((step, i) => <StepCard key={i} step={step} working={view.n === i + 1} />)}
          </div>
        </Msg>
        {view.v === 1 && (
          <div className="dm-msg">
            <div className="dm-box">
              <h4 className="dm-h2">Emberfall</h4>
              <p>A one-page landing site for the Emberfall Minecraft server.</p>
              <Site />
              <p className="dm-gap">Open <b>emberfall.html</b> to see it: it holds the whole site in one file. The separate files are under it.</p>
              <div className="dm-files">
                {[["emberfall.html", "7.9 KB"], ["index.html", "3.1 KB"], ["styles.css", "4.2 KB"], ["script.js", "612 bytes"]].map(([name, size], i) => (
                  <span key={name} className="dm-file"><FileCode2 aria-hidden /><b data-t={i === 0 ? "whole" : undefined}>{name}</b><small>{size}</small></span>
                ))}
              </div>
              <hr />
              <Small><Logo icon={siClaude} /> {CLAUDE} • your own key • {STEPS.length} steps • Results are AI generated</Small>
            </div>
          </div>
        )}
      </>
    ),
    config: () => (
      <div className="dm-msg">
        <div className="dm-box">
          <h5 className="dm-h3">Edited styles.css</h5>
          <p>The heading should lead the page.</p>
          <pre className="dm-code"><span className="dm-del">- .hero h1 {"{"} font-size: 44px; {"}"}</span><span className="dm-add">+ .hero h1 {"{"} font-size: 60px; letter-spacing: -0.02em; {"}"}</span></pre>
        </div>
        <Only />
      </div>
    ),
  },
];

export const AiDemo = () => <Demo scenes={AI_SCENES} />;
