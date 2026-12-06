/**
 * A small night sky for one box (hesis, 19:42 on 2026-12-03: "add shooting stars to the hero, and make the updates
 * thing above look galactic: pitch black but with stars, and small shooting stars"). Tiny stars twinkling at their
 * own pace and a few shooting stars crossing now and then, each on its own long loop so they never fall together.
 * Drawn in CSS (sf-* in the "SHINE AND LIGHTS" block), placed by a fixed seed so the server and browser agree, and
 * still with reduced motion (the stars stay, nothing falls). Put it first inside a box with position: relative and
 * overflow: hidden; it sits behind that box's content.
 */
type Props = { stars?: number; shooting?: number; seed?: number; className?: string };

export function Starfield({ stars = 40, shooting = 3, seed = 5, className }: Props) {
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const dots = Array.from({ length: stars }, () => ({
    x: Math.round(rand() * 1000) / 10,
    y: Math.round(rand() * 1000) / 10,
    z: rand() < 0.15 ? 2 : rand() < 0.5 ? 1.4 : 1,
    d: -Math.round(rand() * 60) / 10,
    t: 3 + Math.round(rand() * 40) / 10,
  }));
  const falls = Array.from({ length: shooting }, (_, i) => ({
    x: 20 + Math.round(rand() * 75),
    y: Math.round(rand() * 45),
    // Long loops of different lengths, staggered, so one crosses every few seconds at most.
    t: 7 + i * 3.3 + Math.round(rand() * 30) / 10,
    d: -(i * 2.7 + Math.round(rand() * 20) / 10),
    w: 70 + Math.round(rand() * 70),
  }));
  return (
    <i aria-hidden className={className ? `sf ${className}` : "sf"}>
      {dots.map((p, i) => (
        <b key={i} className="sf-star" style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.z, height: p.z, animationDelay: `${p.d}s`, animationDuration: `${p.t}s` }} />
      ))}
      {falls.map((f, i) => (
        <b key={`f${i}`} className="sf-fall" style={{ left: `${f.x}%`, top: `${f.y}%`, width: f.w, animationDelay: `${f.d}s`, animationDuration: `${f.t}s` }} />
      ))}
    </i>
  );
}
