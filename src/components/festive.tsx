// The Christmas layer (see src/lib/season.ts for when it is on). Nothing here loads an image or runs
// a script per frame: the snow is three layers of dots moved by the compositor.

/** Light snow over the whole window. It never takes a tap, and stands still for people who ask for less motion. */
export function Snowfall() {
  return (
    <div className="xm-snow" aria-hidden>
      <i><b /></i>
      <i><b /></i>
      <i><b /></i>
    </div>
  );
}

/** A small Santa hat, drawn for bounty: red cap, white trim and bobble, the dark outline of the winter artwork. */
export function SantaHat({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 66 56" className={className} aria-hidden focusable="false">
      <path d="M11 39C12 21 25 7 41 8c11 1 18 10 17 23-4-6-10-8-15-6 4 5 5 10 4 15Z" fill="#c9382f" stroke="#0b1624" strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M20 30c3-9 9-15 17-17" fill="none" stroke="#e2574b" strokeWidth="3" strokeLinecap="round" />
      <rect x="4" y="35" width="49" height="15" rx="7.5" fill="#fff" stroke="#0b1624" strokeWidth="3.4" />
      <circle cx="57" cy="33" r="7.2" fill="#fff" stroke="#0b1624" strokeWidth="3.4" />
    </svg>
  );
}
