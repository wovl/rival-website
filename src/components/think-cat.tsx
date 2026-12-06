/**
 * rival's cat scratching its head (hesis's own drawing, 2026-11-30), with a thought bubble and a "?" rising from
 * its ear. Used on the docs, where people come when they're stuck. Purely decoration, so it is hidden from
 * screen readers.
 */
export function ThinkCat({ className = "" }: { className?: string }) {
  return (
    <div className={`tcat ${className}`} aria-hidden>
      <img src="/images/brand/cat-think.webp?v=2" alt="" width={320} height={411} loading="eager" decoding="async" className="tcat-img" />
      <svg className="tcat-bubble" viewBox="0 0 120 110" fill="none">
        <circle className="tcat-dot tcat-d1" cx="14" cy="100" r="4" />
        <circle className="tcat-dot tcat-d2" cx="28" cy="84" r="6.5" />
        <g className="tcat-cloud">
          <path d="M44 66c-10 0-16-8-13-17 2-7 9-10 15-9 1-11 11-19 23-18 9 1 15 6 18 13 9-2 18 4 19 13 2 10-6 18-15 18H44z" />
          <text x="72" y="58" textAnchor="middle" className="tcat-q">?</text>
        </g>
      </svg>
    </div>
  );
}
