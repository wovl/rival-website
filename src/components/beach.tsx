// rival's beach (hesis, 22:36 on 2026-11-27: "add beach features to the website, similarly coloured to this banner…
// palm trees to bits… pastel, but powerful"). Everything here is drawn for rival, in the banner's colours: sea seen
// from above (BeachScene, behind the homepage hero: hesis's own painting since 23:52 on 2026-11-27), a cartoon palm
// tree (PalmTree) and two floats (SwimRing, BeachBall; not used on the page now). Nothing is copied from the banner itself, and nothing here is a picture file.
// Styles: the BEACH block at the end of styles.css (bh-* and pt-*).

export function SwimRing({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden>
      <circle cx="60" cy="64" r="44" fill="#0c4d54" opacity=".28" />
      <circle cx="60" cy="58" r="44" fill="#fbf3e2" stroke="#16393c" strokeWidth="4" />
      <g fill="#ef9a84">
        <path d="M60 14a44 44 0 0 1 22 6L71 39a22 22 0 0 0-11-3Z" />
        <path d="M104 58a44 44 0 0 1-6 22L79 69a22 22 0 0 0 3-11Z" />
        <path d="M60 102a44 44 0 0 1-22-6l11-19a22 22 0 0 0 11 3Z" />
        <path d="M16 58a44 44 0 0 1 6-22l19 11a22 22 0 0 0-3 11Z" />
      </g>
      <circle cx="60" cy="58" r="44" fill="none" stroke="#16393c" strokeWidth="4" />
      <circle cx="60" cy="58" r="22" fill="#2f968f" stroke="#16393c" strokeWidth="4" />
    </svg>
  );
}

export function BeachBall({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden>
      <circle cx="62" cy="66" r="40" fill="#0c4d54" opacity=".28" />
      <circle cx="60" cy="58" r="40" fill="#fbf3e2" />
      <path d="M60 18a40 40 0 0 1 34 19L60 58Z" fill="#f3dd8a" />
      <path d="M94 37a40 40 0 0 1 0 42L60 58Z" fill="#a9d6ea" />
      <path d="M26 79a40 40 0 0 1 0-42l34 21Z" fill="#ef9a84" />
      <path d="M60 98a40 40 0 0 1-34-19l34-21Z" fill="#9fd9c1" />
      <circle cx="60" cy="58" r="40" fill="none" stroke="#16393c" strokeWidth="4" />
      <circle cx="60" cy="58" r="6" fill="#fbf3e2" stroke="#16393c" strokeWidth="3" />
    </svg>
  );
}

/**
 * The sea behind the homepage hero: hesis's own painting of fish shadows in the shallows (23:52 on 2026-11-27, sent
 * to replace the drawn palms and floats, which read as too cartoony). Upright on phones, turned on its side from
 * 640px (public/images/brand/bounty-sea-tall.webp and -wide.webp), with a soft shade so the words read on it.
 */
export function BeachScene() {
  return (
    <div className="bh-scene" aria-hidden>
      <i className="bh-photo" />
      <i className="bh-shade" />
      <i className="bh-grain" />
    </div>
  );
}

/** A cartoon palm tree, side on, for the corners of a section. `flip` mirrors it. */
export function PalmTree({ className, flip }: { className?: string; flip?: boolean }) {
  const leaf = "M0 0C34-46 92-58 150-22C104-30 58-22 0 0Z";
  const leaves: [number, string][] = [[-158, "#3a9795"], [-116, "#5fb7a1"], [-74, "#8fd0b4"], [-28, "#5fb7a1"], [14, "#3a9795"], [-196, "#8fd0b4"]];
  return (
    <svg className={className ? `pt ${className}` : "pt"} viewBox="0 0 300 400" aria-hidden style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <ellipse cx="150" cy="384" rx="92" ry="13" fill="#e9dfa6" stroke="#16393c" strokeWidth="4" />
      <path d="M136 384C128 300 138 214 168 140" fill="none" stroke="#16393c" strokeWidth="34" strokeLinecap="round" />
      <path d="M136 384C128 300 138 214 168 140" fill="none" stroke="#d6b386" strokeWidth="26" strokeLinecap="round" />
      <g stroke="#16393c" strokeWidth="3" strokeLinecap="round" opacity=".55">
        <path d="M122 340l26 6" /><path d="M121 300l26 4" /><path d="M124 258l26 2" /><path d="M131 216l26 4" /><path d="M142 178l25 8" />
      </g>
      <g className="pt-crown">
        {leaves.map(([deg, fill], i) => (
          <g key={i} transform={`translate(168 138) rotate(${deg}) scale(${i === 5 ? 0.82 : 1})`}>
            <path d={leaf} fill={fill} stroke="#16393c" strokeWidth="4" strokeLinejoin="round" />
            <path d="M8-3C52-30 96-34 138-22" fill="none" stroke="#16393c" strokeWidth="2.5" strokeLinecap="round" opacity=".45" />
          </g>
        ))}
        <circle cx="158" cy="150" r="12" fill="#b98a66" stroke="#16393c" strokeWidth="4" />
        <circle cx="180" cy="154" r="11" fill="#a9785a" stroke="#16393c" strokeWidth="4" />
      </g>
    </svg>
  );
}
