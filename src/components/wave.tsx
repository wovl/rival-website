/**
 * The dividers between homepage sections. Since 11:19 on 2026-11-30 (hesis sent two close-ups of bleed.bot's: "make
 * dividers look like this") each is one ribbon of eleven close parallel dashed lines in a dim grey-teal, running the
 * full width of the screen and fading out at its ends:
 *   slope  falling gently from left to right
 *   rise   rising from left to right
 *   arch   bowing up in the middle
 *   dip    sagging in the middle
 * The dashes drift slowly along the lines; with reduced motion they hold still. Drawn here; no bleed files.
 */
export type WaveShape = "slope" | "rise" | "arch" | "dip";

const W = 1200;
const H = 200;
const LINES = 11;
const GAP = 8.5;

/** The middle line of the ribbon, as a cubic curve from the left edge to the right. */
const SPINE: Record<WaveShape, [number, number, number, number]> = {
  //       y at left, control 1 y, control 2 y, y at right
  slope: [42, 40, 110, 150],
  rise: [150, 110, 40, 42],
  arch: [120, 40, 40, 120],
  dip: [60, 140, 140, 60],
};

export function Wave({ shape = "slope" }: { shape?: WaveShape }) {
  const [a, b, c, d] = SPINE[shape];
  const half = ((LINES - 1) * GAP) / 2;
  return (
    <div className={`wv wv-band wv-${shape}`} aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        {Array.from({ length: LINES }, (_, i) => {
          const o = i * GAP - half;
          return <path key={i} d={`M-20 ${a + o} C 400 ${b + o} 800 ${c + o} ${W + 20} ${d + o}`} />;
        })}
      </svg>
    </div>
  );
}
