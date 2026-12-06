import { useSyncExternalStore } from "react";

/**
 * Whether the recap (src/components/recap.tsx) is open. It is mounted once for the whole site (RecapHost in
 * __root.tsx) and opened from anywhere: the homepage's card, a first visit, or a link ending in ?recap=1.
 */
let open = false;
const listeners = new Set<() => void>();

export function setRecap(next: boolean) {
  if (next === open) return;
  open = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useRecap() {
  return [useSyncExternalStore(subscribe, () => open, () => false), setRecap] as const;
}
