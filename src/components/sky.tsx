/**
 * The night behind the public pages (hesis, 22:47 on 2026-11-25, after bleed.bot's: a dark page with a soft haze and
 * sparse dots). rival's touch is the cat's: the haze is its mauve, and a few of the dots are its eye yellow and
 * glow on and off slowly, like fireflies. The dots are placed by a fixed seed, so the server and the browser draw the
 * same sky. It is fixed behind everything; with reduced motion nothing glows on and off.
 */
const DOTS = (() => {
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  return Array.from({ length: 46 }, (_, i) => ({
    x: Math.round(rand() * 1000) / 10,
    y: Math.round(rand() * 1000) / 10,
    s: rand() < 0.2 ? 3 : 2,
    fly: i % 8 === 3,
    d: Math.round(rand() * 60) / 10,
  }));
})();

export function Sky() {
  return (
    <i aria-hidden className="ct-sky">
      {DOTS.map((dot, i) => (
        <b key={i} data-fly={dot.fly || undefined} style={{ left: `${dot.x}%`, top: `${dot.y}%`, width: dot.s, height: dot.s, animationDelay: `${dot.d}s` }} />
      ))}
    </i>
  );
}
