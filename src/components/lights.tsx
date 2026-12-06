/**
 * The lights behind every public page (hesis, 19:35 on 2026-12-03, with a picture of bleed.bot's glass icons over a
 * dark page with soft glowing dots: "dark, with shines and lights… like fog… so it looks less dull"). Three wide
 * clouds of cool white fog drifting very slowly, and a scatter of small lights, a few of them bigger with a soft halo,
 * fading in and out at their own pace. Everything is fixed behind the page, moved only with transform and opacity (so
 * it stays smooth on phones), placed by a fixed seed (the server and the browser draw the same sky), and still with
 * reduced motion. Styles: lt-* in the "SHINE AND LIGHTS" block at the end of styles.css.
 */
const SPARKS = (() => {
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  return Array.from({ length: 38 }, (_, i) => {
    const big = i % 6 === 0;
    return {
      x: Math.round(rand() * 1000) / 10,
      y: Math.round(rand() * 1000) / 10,
      s: big ? 4 : rand() < 0.35 ? 2.5 : 1.6,
      big,
      d: -Math.round(rand() * 90) / 10,
      t: 5 + Math.round(rand() * 60) / 10,
    };
  });
})();

export function Lights() {
  return (
    <div aria-hidden className="lt">
      <i className="lt-fog lt-fog-a" />
      <i className="lt-fog lt-fog-b" />
      <i className="lt-fog lt-fog-c" />
      {SPARKS.map((p, i) => (
        <b
          key={i}
          className="lt-spark"
          data-big={p.big || undefined}
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s, animationDelay: `${p.d}s`, animationDuration: `${p.t}s` }}
        />
      ))}
    </div>
  );
}
