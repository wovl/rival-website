import { useSyncExternalStore } from "react";

/**
 * Whether the site's page list (the bottom sheet) is open. One sheet serves the whole site: the
 * header's menu button, the swipe bar at the bottom of the screen and the dashboard all open the
 * same one, so the state lives here instead of inside any of them.
 */
let open = false;
const listeners = new Set<() => void>();

export function setSiteMenu(next: boolean) {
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

export function useSiteMenu() {
  return [useSyncExternalStore(subscribe, () => open, () => false), setSiteMenu] as const;
}
